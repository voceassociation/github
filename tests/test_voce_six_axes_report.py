"""Offline validation of six-axis evidence and assurance boundaries."""
import copy
import importlib.util
import json
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("voce_six_axes_report", ROOT / "scripts" / "voce_six_axes_report.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


def state():
    return json.loads((ROOT / "data" / "voce-six-axes-state.json").read_text(encoding="utf-8"))


class ReportTests(unittest.TestCase):
    def test_six_axes_and_pulse_counts_do_not_infer_adoption(self):
        report = MODULE.build(ROOT, state())
        self.assertEqual(len(report["axes"]), 6)
        self.assertEqual(report["pulse"]["targetAgentSlots"], 800)
        registry = json.loads((ROOT / state()["pulse"]["registryPath"]).read_text(encoding="utf-8"))
        self.assertEqual(report["pulse"]["registeredAgentRecords"], len(registry["agents"]))
        self.assertIsNone(report["pulse"]["verifiedAgentCount"])
        self.assertIsNone(report["pulse"]["verifiedCountryCount"])
        self.assertFalse(report["argos"]["independentAuditCompleted"])
        self.assertTrue(all(axis["deploymentVerified"] is False for axis in report["axes"]))
        self.assertTrue(all(axis["agentIntegrationVerified"] is False for axis in report["axes"]))

    def test_quafu_is_historical_pending_observation_only(self):
        report = MODULE.build(ROOT, state())
        axis = next(item for item in report["axes"] if item["id"] == "self_healing")
        self.assertEqual(axis["observation"]["status"], "Queued")
        self.assertEqual(axis["observation"]["collection"], "pending")
        self.assertFalse(axis["observation"]["currentStatusVerified"])
        self.assertFalse(axis["deploymentVerified"])

    def test_refuses_deployment_claim_and_fabricated_agent_count(self):
        for change in ("deployment", "agents", "audit"):
            with self.subTest(change=change):
                candidate = state()
                if change == "deployment":
                    candidate["axes"][0]["deploymentVerified"] = True
                elif change == "agents":
                    candidate["pulse"]["verifiedAgentCount"] = 800
                else:
                    candidate["argos"]["independentAuditCompleted"] = True
                with self.assertRaises(ValueError):
                    MODULE.build(ROOT, candidate)

    def test_refuses_unknown_or_unanchored_evidence(self):
        for change in ("unknown_axis", "invalid_url", "unmatched_run", "secret_field", "pulse_secret", "escape_path"):
            with self.subTest(change=change):
                candidate = state()
                if change == "unknown_axis":
                    candidate["axes"][0]["id"] = "extra"
                elif change == "invalid_url":
                    candidate["axes"][0]["evidence"][0]["url"] = "https://example.invalid/fake"
                elif change == "unmatched_run":
                    candidate["axes"][-1]["observation"]["runId"] = 1
                elif change == "secret_field":
                    candidate["axes"][0]["apiKey"] = "private-test-value"
                elif change == "pulse_secret":
                    candidate["pulse"]["apiKey"] = "private-test-value"
                else:
                    candidate["axes"][0]["sourcePaths"] = ["../private.env"]
                with self.assertRaises(ValueError):
                    MODULE.build(ROOT, candidate)
                self.assertNotIn("private-test-value", str(candidate.get("error", "")))


if __name__ == "__main__":
    unittest.main()
