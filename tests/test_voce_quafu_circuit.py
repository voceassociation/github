import unittest
from types import SimpleNamespace
from unittest.mock import Mock

from scripts.voce_quafu_circuit import collect, select_device, submit


BACKEND = "Dongling"
JOB_ID = "test-job"
SHOTS = 1024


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
    client.job.return_value.result.return_value = SimpleNamespace(**fields)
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
        client.job.return_value.result.assert_called_once_with(timeout=600)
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


if __name__ == "__main__":
    unittest.main()
