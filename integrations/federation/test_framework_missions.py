import copy
import itertools
import unittest

from framework_missions import ROOT, authorize, canonical, digest, load_inputs, mission_batches, plan_for, qualify, snapshot_input


class FrameworkMissionsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.inputs = load_inputs()
        cls.plans = [plan_for(10, 0, cls.inputs), plan_for(80, 10, cls.inputs), plan_for(800, 80, cls.inputs)]

    def test_gated_distinct_assignments(self):
        first, second, _ = self.plans
        all_items = list(itertools.chain.from_iterable(self.plans))
        self.assertEqual([len(p) for p in self.plans], [10, 70, 720])
        self.assertEqual(len({m["missionId"] for m in all_items}), 800)
        self.assertEqual(len({m["slotId"] for m in all_items}), 800)
        self.assertEqual(len({m["mission"] for m in all_items}), 800)
        self.assertEqual(len({m["slotId"].split("--")[1] for m in first + second}), 80)
        self.assertEqual(len({m["slotId"].split("--")[0] for m in first}), 10)
        with self.assertRaises(ValueError):
            plan_for(800, 0, self.inputs)

    def test_bounded_batches(self):
        all_items = list(itertools.chain.from_iterable(self.plans))
        batches = mission_batches(all_items)
        self.assertEqual(len(batches), 80)
        self.assertTrue(all(len(b) == 10 for b in batches))
        self.assertEqual(list(itertools.chain.from_iterable(batches)), all_items)
        self.assertEqual(mission_batches([]), [])
        self.assertEqual([len(b) for b in mission_batches(all_items[:21])], [10, 10, 1])
        with self.assertRaises(ValueError):
            mission_batches(all_items + [all_items[0]])
        with self.assertRaises(ValueError):
            mission_batches([all_items[0], all_items[0]])

    def test_authorization(self):
        plan = self.plans[0]
        ok = {**plan[0], "epoch": 1}
        self.assertEqual(authorize(plan, [ok]), [ok])
        for grants in [[ok, ok], [{**ok, "epoch": True}], [{**ok, "missionId": "other"}]]:
            with self.assertRaises(ValueError):
                authorize(plan, grants)

    def test_mission_identity_tracks_inputs(self):
        copied = copy.deepcopy(self.inputs)
        copied[1]["china"]["languages"].append("test")
        changed = plan_for(10, 0, copied)
        self.assertNotEqual(changed[0]["missionId"], self.plans[0][0]["missionId"])
        self.assertEqual(changed[1:], self.plans[0][1:])

    def test_verifiable_input_and_candidate_metrics(self):
        scope = snapshot_input(*self.inputs, "brand-guardian", "gcc-mena")
        data = (ROOT / "voce-connect/profiles/brand-guardian.txt").read_bytes()
        records = [{"id": "Qwen/test", "url": "https://huggingface.co/Qwen/test",
                    "license": None, "gated": False, "pipelineTag": None}]
        result = qualify(scope, records, data)
        self.assertEqual(result["metadataReviewCount"], 1)
        self.assertEqual(result["languageTrialsPerformed"], 0)
        self.assertEqual(result["languageTrialsRequired"], ["ar", "en"])
        self.assertEqual(result["profileSha256"], digest(data))
        self.assertEqual(canonical(result), canonical(dict(reversed(list(result.items())))))
        with self.assertRaises(ValueError):
            qualify(scope, records, data + b"tampered")
        with self.assertRaises(ValueError):
            qualify(scope, [], data)


if __name__ == "__main__":
    unittest.main()
