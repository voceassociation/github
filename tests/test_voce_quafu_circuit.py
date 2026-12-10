import io
import json
import os
import runpy
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from scripts.voce_quafu_circuit import CircuitTaskFailure, collect, select_device, submit


BACKEND = "Dongling"
JOB_ID = "test-job"
SHOTS = 1024
SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "voce_quafu_circuit.py"


def device(name=BACKEND, kind="real", status="online", min_shots=SHOTS):
    return {
        "name": name,
        "kind": kind,
        "paradigm": "gate",
        "status": status,
        "n_qubits": 8,
        "queue": 0,
        "limits": {
            "method": "hardware" if kind == "real" else "statevector",
            "min_shots": min_shots,
            "max_shots": 8192,
            "shots_step": min_shots,
        },
    }


def client_for_submit(remaining=3):
    client = Mock(spec=["stats", "devices", "submit"])
    client.stats.return_value = {
        "quota": {"real": {"remaining": remaining, "used": 7, "limit": 10, "hard_limit": 20}}
    }
    client.devices.return_value = [device()]
    client.submit.return_value = SimpleNamespace(id=JOB_ID)
    return client


def client_for_result(**changes):
    fields = {
        "ok": True,
        "status": "Finished",
        "error": None,
        "target": BACKEND,
        "backend": BACKEND,
        "shots_requested": SHOTS,
        "shots_returned": SHOTS,
        "counts": {"00": 511, "11": 513},
        "task_id": JOB_ID + "-1",
        "bit_order": "c0_rightmost",
        "n_clbits": 2,
        "calibration_id": "test-calibration",
        "compiler": {},
        "measurements": [],
        "executed_qasm": "",
        "raw": {},
    }
    fields.update(changes)
    client = Mock(spec=["job"])
    client.job.return_value.results.return_value = [SimpleNamespace(**fields)]
    return client


class SelectDeviceTests(unittest.TestCase):
    def test_selects_online_hardware_and_its_minimum_shots(self):
        devices = [
            device("sim", kind="sim"),
            device("offline-device", status="offline"),
            device("other-device", min_shots=2048),
            device(min_shots=256),
        ]
        self.assertEqual(select_device(devices), (BACKEND, 256))

    def test_rejects_device_requiring_more_than_shot_cap(self):
        with self.assertRaises(ValueError):
            select_device([device(min_shots=2048)])

    def test_requested_device_must_meet_the_same_bounds(self):
        devices = [
            device(),
            device("sim", kind="sim"),
            device("offline", status="offline"),
            device("costly", min_shots=2048),
            dict(device("narrow"), n_qubits=1),
        ]
        for name in ("sim", "offline", "costly", "narrow", "missing", BACKEND.lower()):
            with self.subTest(name=name), self.assertRaises(ValueError):
                select_device(devices, name)


class SubmitTests(unittest.TestCase):
    def test_submits_one_named_circuit_and_returns_reattachment_details(self):
        client = client_for_submit()
        self.assertEqual(submit(client, "voce-test"), (JOB_ID, BACKEND, SHOTS))
        client.stats.assert_called_once()
        client.devices.assert_called_once()
        client.submit.assert_called_once()
        arguments = client.submit.call_args
        circuit = arguments.args[0] if arguments.args else arguments.kwargs["circuits"]
        self.assertIsInstance(circuit, str)
        self.assertIn("OPENQASM 2.0", circuit)
        self.assertEqual(arguments.kwargs["name"], "voce-test")
        self.assertEqual(arguments.kwargs["target"], BACKEND)
        self.assertEqual(arguments.kwargs["shots"], SHOTS)

    def test_stops_when_normal_quota_is_exhausted(self):
        client = client_for_submit(remaining=0)
        with self.assertRaises(ValueError):
            submit(client, "voce-test")
        client.submit.assert_not_called()

    def test_stops_at_hard_limit(self):
        client = client_for_submit()
        quota = client.stats.return_value["quota"]["real"]
        quota["hard_limit"] = quota["used"]
        with self.assertRaises(ValueError):
            submit(client, "voce-test")
        client.submit.assert_not_called()


class CollectTests(unittest.TestCase):
    def test_reattaches_once_and_preserves_observed_counts(self):
        client = client_for_result()
        entry = collect(client, JOB_ID, BACKEND, SHOTS)
        client.job.assert_called_once_with(JOB_ID)
        client.job.return_value.results.assert_called_once_with(timeout=600)
        self.assertEqual(entry["counts"], {"00": 511, "11": 513})
        self.assertEqual(entry["backend"], BACKEND)
        self.assertEqual(entry["shotsReturned"], SHOTS)

    def test_rejects_wrong_target_or_executing_backend(self):
        for field in ("target", "backend"):
            with self.subTest(field=field):
                client = client_for_result(**{field: BACKEND + "-sim"})
                with self.assertRaises(ValueError):
                    collect(client, JOB_ID, BACKEND, SHOTS)

    def test_rejects_malformed_or_inconsistent_counts(self):
        for counts in (
            {"00": 511, "11": 512},
            {"00": -1, "11": 1025},
            {"02": SHOTS},
            {"000": SHOTS},
            {"00": True, "11": 1023},
            {"00": 1.5, "11": 1022.5},
        ):
            with self.subTest(counts=counts):
                with self.assertRaises(ValueError):
                    collect(client_for_result(counts=counts), JOB_ID, BACKEND, SHOTS)

    def test_rejects_invalid_returned_shot_totals(self):
        for total in (0, SHOTS + 1, float("nan"), float("inf"), True):
            with self.subTest(total=total):
                with self.assertRaises(ValueError):
                    collect(client_for_result(shots_returned=total), JOB_ID, BACKEND, SHOTS)

    def test_rejects_mismatched_requested_shots(self):
        with self.assertRaises(ValueError):
            collect(client_for_result(shots_requested=2048), JOB_ID, BACKEND, SHOTS)

    def test_rejects_empty_or_multi_task_job(self):
        client = client_for_result()
        results = client.job.return_value.results
        task = results.return_value[0]
        for unexpected in ([], [task, task]):
            results.return_value = unexpected
            with self.subTest(size=len(unexpected)), self.assertRaises(ValueError):
                collect(client, JOB_ID, BACKEND, SHOTS)

    def test_rejects_cancelled_result_with_no_provider_error(self):
        client = client_for_result(status="Cancelled", ok=False, error=None)
        with self.assertRaises(CircuitTaskFailure) as caught:
            collect(client, JOB_ID, BACKEND, SHOTS)
        diagnostic = json.loads(str(caught.exception))
        self.assertEqual(diagnostic["status"], "Cancelled")
        self.assertIsNone(diagnostic["retryable"])

    def test_unrecognized_or_freeform_fields_are_never_printed(self):
        client = client_for_result(ok=False, status="Bad input with private content",
                                   error={"category": "qf_private", "stage": "private stage",
                                          "retryable": "private flag", "detail": "private detail"})
        with self.assertRaises(CircuitTaskFailure) as caught:
            collect(client, JOB_ID, BACKEND, SHOTS)
        self.assertEqual(json.loads(str(caught.exception)), {
            "status": "unknown", "category": None, "stage": None, "retryable": None,
        })


class CommandTests(unittest.TestCase):
    def run_cli(self, client, arguments, **env):
        environment = {"QUAFU_API_KEY": "mock-test-key", **env}
        module = SimpleNamespace(Client=lambda **kwargs: client)
        with (patch.dict(os.environ, environment, clear=True),
              patch.dict(sys.modules, {"quafu": module}),
              patch.object(sys, "argv", [str(SCRIPT), *arguments])):
            runpy.run_path(str(SCRIPT), run_name="__main__")

    def test_submit_uses_exact_hardware_target_from_environment(self):
        client = client_for_submit()
        client.devices.return_value = [device(min_shots=128), device("Baihua")]
        with redirect_stdout(io.StringIO()):
            self.run_cli(client, ["submit"], QUAFU_TARGET="Baihua")
        self.assertEqual(client.submit.call_args.kwargs["target"], "Baihua")
        self.assertEqual(client.submit.call_args.kwargs["shots"], SHOTS)

    def test_failed_task_exits_nonzero_with_safe_diagnostic(self):
        client = client_for_result(ok=False, status="Failed", counts=None, error={
            "category": "runtime.deviceUnavailable", "stage": "hardware", "retryable": False,
            "detail": "private token", "vars": {"private": "value"},
        })
        stderr, stdout = io.StringIO(), io.StringIO()
        with redirect_stderr(stderr), redirect_stdout(stdout), self.assertRaises(SystemExit) as caught:
            self.run_cli(client, ["collect", JOB_ID, BACKEND, str(SHOTS)])
        self.assertNotEqual(caught.exception.code, 0)
        self.assertEqual(stdout.getvalue(), "")
        self.assertNotIn("private", stderr.getvalue())
        diagnostic = json.loads(stderr.getvalue().split(": ", 1)[1])
        self.assertEqual(diagnostic["status"], "Failed")
        self.assertEqual(diagnostic["category"], "runtime.deviceUnavailable")
        self.assertEqual(diagnostic["stage"], "hardware")
        self.assertIs(diagnostic["retryable"], False)
        self.assertIn("unavailable", diagnostic["explanation"])


if __name__ == "__main__":
    unittest.main()
