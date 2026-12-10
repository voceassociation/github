"""Safety checks for the read-only QUAFU access probe (no network)."""
import importlib.util
import os
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / "scripts/voce_quantum_provider_probe.py"
SPEC = importlib.util.spec_from_file_location("voce_quantum_provider_probe", SCRIPT)
probe = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(probe)


class ProbeTests(unittest.TestCase):
    def client_module(self, stats):
        record = {"identity_calls": 0, "stats_calls": 0, "submit_calls": 0}

        class Client:
            def __init__(self, api_key):
                self.api_key = api_key

            def whoami(self):
                record["identity_calls"] += 1

            def stats(self):
                record["stats_calls"] += 1
                return stats

            def submit(self, *args, **kwargs):
                record["submit_calls"] += 1
                raise AssertionError("Probe must never submit")

        return types.SimpleNamespace(Client=Client), record

    def test_missing_key_stops_before_import(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaisesRegex(ValueError, "QUAFU_API_KEY"):
                probe.quafu_probe()

    def test_valid_quota_is_read_only_and_does_not_echo_key(self):
        sdk, calls = self.client_module({"quota": {"real": {
            "remaining": 500, "used": 0, "hard_limit": 500,
            "resets_at": "2026-12-10T23:00:00+08:00"}}})
        with patch.dict(sys.modules, {"quafu": sdk}), patch.dict(os.environ, {"QUAFU_API_KEY": "secret-test-value"}):
            result = probe.quafu_probe()
        self.assertEqual(result["status"], "authenticated-read-only")
        self.assertEqual(result["realDeviceQuota"]["remaining"], 500)
        self.assertNotIn("secret-test-value", str(result))
        self.assertEqual(calls, {"identity_calls": 1, "stats_calls": 1, "submit_calls": 0})

    def test_missing_real_quota_fails_closed(self):
        sdk, calls = self.client_module({"quota": {}})
        with patch.dict(sys.modules, {"quafu": sdk}), patch.dict(os.environ, {"QUAFU_API_KEY": "secret-test-value"}):
            with self.assertRaisesRegex(RuntimeError, "quota unavailable"):
                probe.quafu_probe()
        self.assertEqual(calls["submit_calls"], 0)

    def test_malformed_real_quota_fails_closed(self):
        sdk, calls = self.client_module({"quota": {"real": {"remaining": True, "used": 0, "hard_limit": 500}}})
        with patch.dict(sys.modules, {"quafu": sdk}), patch.dict(os.environ, {"QUAFU_API_KEY": "secret-test-value"}):
            with self.assertRaisesRegex(RuntimeError, "quota unavailable"):
                probe.quafu_probe()
        self.assertEqual(calls["submit_calls"], 0)


if __name__ == "__main__":
    unittest.main()
