"""Offline safety and idempotence checks for read-only Quafu reconciliation."""
import importlib.util
import io
import json
import os
import pathlib
import runpy
import sys
import types
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest.mock import Mock, patch


ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
SPEC = importlib.util.spec_from_file_location("voce_quafu_reconcile", ROOT / "scripts" / "voce_quafu_reconcile.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


def client_with(status, result=None):
    client = Mock(spec=["job", "devices"])
    client.job.return_value.status.return_value = status
    client.job.return_value.results.return_value = result
    client.devices.return_value = [{"name": "Baihua", "queue": 545, "private": "secret"}]
    return client


def measurement():
    return types.SimpleNamespace(ok=True, status="Finished", error=None, backend="Baihua",
                                 target="Baihua", shots_requested=1024, shots_returned=1024,
                                 counts={"00": 500, "11": 524})


class ReconcileTests(unittest.TestCase):
    def test_queue_is_status_only_and_repeat_is_idempotent(self):
        client = client_with("Queued")
        first = MODULE.reconcile(client, "existing-job", "Baihua", 1024)
        second = MODULE.reconcile(client, "existing-job", "Baihua", 1024)
        self.assertEqual(first, second)
        self.assertEqual(first["collection"], "pending")
        self.assertEqual(first["deviceQueue"], 545)
        self.assertNotIn("measurement", first)
        client.job.return_value.results.assert_not_called()
        self.assertEqual(client.job.call_args_list, [unittest.mock.call("existing-job")] * 2)
        self.assertFalse(hasattr(client, "submit"))

    def test_finished_retrieves_validated_counts_and_stable_digest(self):
        client = client_with("Finished", [measurement()])
        first = MODULE.reconcile(client, "existing-job", "Baihua", 1024)
        second = MODULE.reconcile(client, "existing-job", "Baihua", 1024)
        self.assertEqual(first, second)
        self.assertEqual(first["collection"], "complete")
        self.assertEqual(first["measurement"]["counts"], {"00": 500, "11": 524})
        self.assertEqual(len(first["measurementSha256"]), 64)
        self.assertEqual(client.job.return_value.results.call_args_list,
                         [unittest.mock.call(timeout=600)] * 2)
        self.assertFalse(hasattr(client, "submit"))

    def test_partial_and_terminal_states_never_collect(self):
        for state, expected in [("Running", "pending"), ("PartiallyFinished", "pending"),
                                ("Failed", "terminal_failure"), ("Cancelled", "terminal_failure")]:
            with self.subTest(state=state):
                client = client_with(state)
                self.assertEqual(MODULE.reconcile(client, "existing-job", "Baihua", 1024)["collection"], expected)
                client.job.return_value.results.assert_not_called()

    def test_malformed_counts_fail_closed(self):
        client = client_with("Finished", [measurement()])
        client.job.return_value.results.return_value[0].counts = {"00": 9999}
        with self.assertRaises(ValueError):
            MODULE.reconcile(client, "existing-job", "Baihua", 1024)

    def test_unknown_status_fails_closed(self):
        client = client_with("private", [measurement()])
        with self.assertRaises(ValueError):
            MODULE.reconcile(client, "existing-job", "Baihua", 1024)
        client.job.return_value.results.assert_not_called()

    def test_cli_masks_provider_exception_and_never_submits(self):
        client = client_with("Finished")
        client.job.return_value.results.side_effect = RuntimeError("private provider token")
        stderr, stdout = io.StringIO(), io.StringIO()
        with (patch.dict(os.environ, {"QUAFU_API_KEY": "private-api-key", "PREVIOUS_RUN": "123"}, clear=True),
              patch.dict(sys.modules, {"quafu": types.SimpleNamespace(Client=lambda **kwargs: client)}),
              patch.object(MODULE, "recover", return_value=("existing-job", "Baihua", 1024)),
              redirect_stderr(stderr), redirect_stdout(stdout)):
            with self.assertRaises(SystemExit) as caught:
                MODULE.main() if False else self._invoke_cli()
        self.assertEqual(caught.exception.code, 1)
        self.assertEqual(stdout.getvalue(), "")
        self.assertEqual(stderr.getvalue(), "Quafu reconciliation failed (RuntimeError).\n")
        self.assertFalse(hasattr(client, "submit"))

    def _invoke_cli(self):
        with patch("voce_quafu_receipt.recover", return_value=("existing-job", "Baihua", 1024)):
            runpy.run_path(str(ROOT / "scripts" / "voce_quafu_reconcile.py"), run_name="__main__")


if __name__ == "__main__":
    unittest.main()
