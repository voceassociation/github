"""Meaningful offline checks for the synthetic world/edge research slice."""

import importlib.util
import pathlib
import unittest


MODULE = pathlib.Path(__file__).resolve().parents[1] / "research" / "world_edge_demo.py"
spec = importlib.util.spec_from_file_location("world_edge_demo", MODULE)
demo = importlib.util.module_from_spec(spec)
import sys
sys.modules[spec.name] = demo
spec.loader.exec_module(demo)


class WorldEdgeTests(unittest.TestCase):
    def test_fedavg_uses_site_sample_counts(self):
        self.assertAlmostEqual(demo.aggregate([(0.5, 10), (1.0, 30)]), 0.875)

    def test_shift_is_visible_and_reproducible(self):
        first = demo.run()
        self.assertEqual(first, demo.run())
        self.assertGreater(first["synthetic_generalisation_gap_rmse"], 0.1)
        self.assertLess(first["shifted_target_rmse"], first["shifted_target_zero_gain_baseline_rmse"])
        self.assertEqual(first["status"], "synthetic_research_demo")

    def test_public_result_excludes_local_observations(self):
        report = demo.run()
        self.assertNotIn("observations", report)
        self.assertNotIn("rows", report)
        self.assertIn("no_secure_aggregation", report["privacy"])

    def test_malformed_updates_and_configs_fail_closed(self):
        with self.assertRaises(ValueError):
            demo.aggregate([(0.5, 10), (float("nan"), 3)])
        with self.assertRaises(ValueError):
            demo.aggregate([(0.5, 10), (1.0, True)])
        with self.assertRaises(ValueError):
            demo.run(demo.Configuration(target_gain=float("nan")))


if __name__ == "__main__":
    unittest.main()
