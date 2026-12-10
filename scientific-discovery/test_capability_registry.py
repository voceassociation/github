import json
import subprocess
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
REGISTRY = ROOT / "data" / "voce-global-agent-network.json"


class RegistryCapabilityTests(unittest.TestCase):
    def test_descriptor_and_executable_commands(self):
        registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
        capability = registry["scientificDiscoveryEvaluation"]
        self.assertEqual(capability["id"], "voce-atlas-scientific-discovery")
        self.assertEqual(capability["status"], "prototype-offline-ci-verified")
        self.assertEqual(capability["availability"], "operator-local-on-demand; per-host-connection-unverified")
        self.assertEqual(capability["connectedRegionalConfigurations"], 0)
        self.assertEqual(capability["clinicalUse"], False)
        self.assertEqual(capability["automaticPublication"], False)
        self.assertIn("/actions/runs/48669866542", capability["evidence"]["ciRun"])
        for key in ("atlasQuery", "syntheticEvaluate"):
            command = capability["commands"][key]
            self.assertIsInstance(command, list)
            self.assertEqual(command[:2], ["python3", "scientific-discovery/discovery.py"])
            result = subprocess.run([sys.executable, *command[1:]], cwd=ROOT, capture_output=True,
                                    text=True, check=True, timeout=20)
            output = json.loads(result.stdout)
            if key == "atlasQuery":
                self.assertGreater(len(output["documented_relations"]), 0)
                self.assertTrue(all(x["evidence"] and x["inference_boundary"]
                                    for x in output["documented_relations"]))
            else:
                self.assertEqual(output["scope"], "synthetic")
                self.assertEqual(output["holdout_count"], 1)
                self.assertEqual(output["path_model_precision"], 1.0)
                self.assertEqual(output["popularity_baseline_precision"], 0.0)


if __name__ == "__main__":
    unittest.main()
