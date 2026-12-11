"""Offline status-only diagnostics for a prior hardware submission."""
import importlib.util
import pathlib
import sys
import types
import unittest
from unittest.mock import Mock


ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
sys.modules.setdefault("voce_quafu_receipt", types.SimpleNamespace(recover=lambda run_id: None))
spec = importlib.util.spec_from_file_location("voce_quafu_status", ROOT / "scripts" / "voce_quafu_status.py")
status_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(status_module)


class FakeClient:
    def __init__(self, status, devices):
        self.result = status
        self.device_rows = devices
        self.requested = None

    def job(self, job_id):
        self.requested = job_id
        return types.SimpleNamespace(status=lambda: self.result)

    def devices(self):
        return self.device_rows


class StatusTests(unittest.TestCase):
    def test_pending_existing_job_and_public_device_queue(self):
        client = FakeClient("Queued", [{"name": "Baihua", "queue": 12, "private": "never log"}])
        result = status_module.inspect(client, "existing-id", "Baihua", 1024)
        self.assertEqual(result, {"jobId": "existing-id", "backend": "Baihua",
                                  "shotsRequested": 1024, "status": "Queued", "deviceQueue": 12})
        self.assertEqual(client.requested, "existing-id")

    def test_finished_is_only_status_not_measurements(self):
        result = status_module.inspect(FakeClient("Finished", []), "existing-id", "Baihua", 1024)
        self.assertEqual(result["status"], "Finished")
        self.assertNotIn("counts", result)

    def test_unknown_status_fails_closed(self):
        with self.assertRaises(ValueError):
            status_module.inspect(FakeClient("secret text", []), "existing-id", "Baihua", 1024)

    def test_terminal_status_does_not_query_the_device_queue(self):
        for state in ("Finished", "PartiallyFinished", "Failed", "Cancelled"):
            with self.subTest(state=state):
                client = FakeClient(state, [])
                client.devices = Mock()
                result = status_module.inspect(client, "existing-id", "Baihua", 1024)
                client.devices.assert_not_called()
                self.assertNotIn("deviceQueue", result)

    def test_malformed_queue_metadata_preserves_known_job_status(self):
        for rows in (None, {"unexpected": True}, [None, "unexpected"]):
            with self.subTest(rows=rows):
                result = status_module.inspect(FakeClient("Queued", rows), "existing-id", "Baihua", 1024)
                self.assertEqual(result["status"], "Queued")
                self.assertNotIn("deviceQueue", result)

    def test_unavailable_queue_does_not_fail_status(self):
        client = FakeClient("Running", [])
        client.devices = lambda: (_ for _ in ()).throw(RuntimeError("private provider details"))
        result = status_module.inspect(client, "existing-id", "Baihua", 1024)
        self.assertNotIn("deviceQueue", result)


if __name__ == "__main__":
    unittest.main()
