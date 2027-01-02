import unittest

from frontier_reliability import (
    CHECK_SEEDS, CONTEXT, EVAL_START, N, PROFILES, SCENARIOS, SEEDS,
    aggregate, decisions, evaluate_fixture, run, simulate,
)


class FrontierReliabilityTests(unittest.TestCase):
    def test_fixed_scope_reproducible_fixtures(self):
        for domain in PROFILES:
            a = simulate(domain, "clean", SEEDS[0])
            self.assertEqual(a, simulate(domain, "clean", SEEDS[0]))
            self.assertEqual(len(a[0]), N)
            self.assertNotEqual(a, simulate(domain, "clean", SEEDS[1]))
        self.assertEqual(len(PROFILES), 5)
        self.assertEqual(len(SEEDS), 8)

    def test_causal_decision_before_current_observation(self):
        obs, _, _ = simulate("civil-drone", "clean", SEEDS[0])
        changed = [dict(row) for row in obs]
        for row in changed[170:]:
            row["value"] = None
        left, right = decisions("civil-drone", obs), decisions("civil-drone", changed)
        for a, b in zip(left, right):
            if a["origin"] <= 170:
                self.assertEqual(a, b)

    def test_hard_faults_block_context(self):
        for domain in PROFILES:
            for scenario in ("missing", "clock_fault"):
                obs, _, faults = simulate(domain, scenario, CHECK_SEEDS[0])
                for d in decisions(domain, obs):
                    if any(i in faults for i in range(d["origin"]-CONTEXT, d["origin"])):
                        self.assertNotEqual(d["reason"], "accepted")

    def test_no_metric_without_accepted_origins(self):
        r = aggregate([dict(requests=1, accepted=0, absolute_error_sum=0,
                            persistence_error_sum_same_origins=0, covered=0, interval_width_sum=0,
                            fault_context_requests=1, fault_context_accepted=0,
                            reason_counts={"context":1})])
        self.assertIsNone(r["accepted_mae"])
        self.assertIsNone(r["empirical_band_coverage"])
        self.assertEqual(r["abstained"], 1)

    def test_big_invalid_observation_never_passes(self):
        obs, _, _ = simulate("education-avatar", "clean", SEEDS[0])
        obs[145]["value"] = 10**1000
        for row in decisions("education-avatar", obs):
            if 146 <= row["origin"] <= 145+CONTEXT:
                self.assertNotEqual(row["reason"], "accepted")
        with self.assertRaises(ValueError):
            decisions("unregistered", obs)
        with self.assertRaises(ValueError):
            decisions("civil-drone", obs+obs)

    def test_retrospective_denominators_and_same_origin_baseline(self):
        obs, truth, _ = simulate("predictive-medicine", "corrupt", CHECK_SEEDS[0])
        accepted = [r for r in decisions("predictive-medicine", obs) if r["reason"] == "accepted"]
        x = evaluate_fixture("predictive-medicine", "corrupt", CHECK_SEEDS[0])
        self.assertEqual(x["requests"], N-EVAL_START)
        self.assertEqual(x["accepted"], len(accepted))
        self.assertAlmostEqual(x["persistence_error_sum_same_origins"],
                               sum(abs(r["baseline"]-truth[r["origin"]]) for r in accepted))
        self.assertEqual(sum(x["reason_counts"].values()), x["requests"])

    def test_guard_comparison_fixed_report_and_no_action(self):
        report = run()
        self.assertEqual(report["fixtures"],len(PROFILES)*len(SCENARIOS)*len(SEEDS))
        for key in ("provider_calls","foundation_model_calls","control_commands","clinical_decisions","learner_decisions"):
            self.assertEqual(report[key],0)
        self.assertFalse(report["promotion_authorized"])
        guarded=original=0
        for domain in report["domains"].values():
            c=domain["scenarios"]["corrupt"]
            guarded+=c["additional_seed_check"]["fault_context_accepted"]
            original+=c["additional_seed_check_without_guard"]["fault_context_accepted"]
        self.assertLess(guarded,original)


if __name__ == "__main__":
    unittest.main()
