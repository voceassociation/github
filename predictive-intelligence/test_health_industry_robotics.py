import unittest
from health_industry_robotics import MODELS, SCENARIOS, run_pilot, synthetic_series, load_models
from pathlib import Path


class HealthIndustryRoboticsTest(unittest.TestCase):
    def test_synthetic_scope_and_actual_sdk(self):
        report = run_pilot()
        self.assertEqual(report["data_class"], "synthetic")
        self.assertEqual(report["model_mode"], "classical-baselines-only")
        self.assertEqual(report["provider_calls"], 0)
        self.assertEqual(report["robot_commands"], 0)
        self.assertFalse(report["ibm"]["hardware_verified_in_this_run"])
        self.assertEqual(set(report["results"]), set(SCENARIOS))
        for result in report["results"].values():
            self.assertEqual(result["forecast"]["observations"], 24)
            self.assertEqual(result["quantum_sdk"]["classical"]["optimum"], 4)
            self.assertEqual(result["quantum_sdk"]["compute"]["cloudCalls"], 0)
            self.assertEqual(result["quantum_sdk"]["status"], "local-simulation-completed")

    def test_model_adapter_contract(self):
        # Test doubles only: this validates wiring, not model inference.
        report = run_pilot({key:lambda h: h[-1] for key in MODELS}, reference=lambda name: {})
        for result in report["results"].values():
            for model in MODELS:
                self.assertEqual(result["experts"][model]["observations"], 24)
        with self.assertRaises(ValueError):
            run_pilot({"time-moe-50m":lambda h: h[-1]})

    def test_reproducible_distinct_scenarios(self):
        series = [synthetic_series(name) for name in SCENARIOS]
        self.assertTrue(all(len(s) == 160 for s in series))
        self.assertEqual(len({tuple(s) for s in series}), len(SCENARIOS))
        self.assertEqual(series[0], synthetic_series(next(iter(SCENARIOS))))

    def test_model_review_required(self):
        with self.assertRaises(ValueError):
            load_models(Path("."), False)

    def test_failed_expert_is_reported(self):
        def broken(history):
            return float("nan")
        report = run_pilot(
            {"time-moe-50m":broken, "timer-base-84m":lambda h:h[-1]},
            reference=lambda name: {})
        for r in report["results"].values():
            self.assertIn("time-moe-50m", r["forecast"]["quarantined"])


if __name__ == "__main__":
    unittest.main()
