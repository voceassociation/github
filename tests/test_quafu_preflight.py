import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from voce_quafu_preflight import execute, validated_route


def route():
    return {
        "schema": "voce.quantum.gateway.v1", "requestedProvider": "quafu",
        "executedProvider": "local-cpu", "remoteSubmission": False, "providerCalls": 0,
        "reference": {"schema": "voce.quantum.evaluation.v1", "dataClass": "synthetic",
                      "problem": "unweighted-maxcut", "vertices": 2, "edges": [[0, 1]],
                      "quantum": {"gamma": 0.2, "beta": 0.1}},
        "portableCircuit": {"format": "OpenQASM 2.0", "text": "\n".join([
            "OPENQASM 2.0;", 'include "qelib1.inc";', "qreg q[2];", "creg c[2];",
            "h q[0];", "h q[1];", "cx q[0],q[1];", "rz(-0.2) q[1];",
            "cx q[0],q[1];", "rx(0.2) q[0];", "rx(0.2) q[1];",
            "measure q[0] -> c[0];", "measure q[1] -> c[1];"])}}


class MockClient:
    def __init__(self):
        self.submit_calls = 0
        self.quota = {"used": 2, "remaining": 498, "limit": 500, "hard_limit": 5000}
        self.device = {"name": "Dongling", "kind": "real", "paradigm": "gate",
                       "status": "online", "n_qubits": 10,
                       "limits": {"max_qubits": 10, "min_shots": 1024,
                                  "max_shots": 8192, "shots_step": 1024,
                                  "max_tasks_per_job": 1, "method": "hardware"}}

    def whoami(self):
        return {"username": "hidden"}

    def stats(self):
        return {"quota": {"real": self.quota}}

    def devices(self):
        return [self.device]

    def submit(self, *args, **kwargs):
        self.submit_calls += 1
        raise AssertionError("Hardware submission prohibited")


class PreflightTests(unittest.TestCase):
    def test_local_plan_and_read_only_probe(self):
        client = MockClient()
        self.assertEqual(execute(route(), "Dongling")["status"], "local-plan-only")
        result = execute(route(), "Dongling", client)
        self.assertEqual(result["status"], "read-only-preflight-passed")
        self.assertFalse(result["hardwareSubmissionEnabled"])
        self.assertEqual(result["remainingBefore"], 498)
        self.assertEqual(client.submit_calls, 0)

    def test_quota_and_device_fail_closed(self):
        client = MockClient()
        client.quota = {"remaining": 498}
        with self.assertRaises(RuntimeError):
            execute(route(), "Dongling", client)
        client = MockClient()
        client.device["status"] = "offline"
        with self.assertRaises(RuntimeError):
            execute(route(), "Dongling", client)
        self.assertEqual(client.submit_calls, 0)

    def test_rejects_patient_and_modified_circuit(self):
        case = route()
        case["reference"]["dataClass"] = "patient"
        with self.assertRaises(ValueError):
            validated_route(case)
        case = route()
        case["portableCircuit"]["text"] = case["portableCircuit"]["text"].replace("rz(-0.2)", "rz(0.2)")
        with self.assertRaises(ValueError):
            validated_route(case)


if __name__ == "__main__":
    unittest.main()
