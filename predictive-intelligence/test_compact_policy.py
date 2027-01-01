import unittest
from compact_policy import replay


class CompactTests(unittest.TestCase):
    def test_constant_signal_and_matching_origins(self):
        r = replay([20.0] * 128)
        self.assertAlmostEqual(r['mae'], 0.0)
        self.assertEqual(r['observations'], 24)
        self.assertEqual(r['trace'][0]['origin'], 104)
        self.assertEqual(r['network_calls'], 0)
        self.assertEqual(r['model_inference_calls'], 0)
    def test_causality_future_change(self):
        a = [10 + i % 13 for i in range(128)]
        b = a[:114] + [1000] * 14
        aa, bb = replay(a), replay(b)
        for left, right in zip(aa['trace'], bb['trace']):
            if left['origin'] <= 114:
                self.assertEqual(left['forecast'], right['forecast'])
    def test_invalid_input_rejected(self):
        for bad in (float('nan'), float('inf'), -1, True, '20', 10**1000):
            with self.assertRaises(ValueError):
                replay([20] * 127 + [bad])
        with self.assertRaises(ValueError):
            replay([20] * 119)
    def test_forecasts_bounded_by_recent_values(self):
        v = [10 + i % 13 for i in range(128)]
        for row in replay(v)['trace']:
            h = v[row['origin']-32:row['origin']]
            self.assertGreaterEqual(row['forecast'], min(h) - 1e-9)
            self.assertLessEqual(row['forecast'], max(h) + 1e-9)


if __name__ == '__main__':
    unittest.main()
