import math
import unittest
import tempfile
from pathlib import Path
from chinese_forecasters import forecast, compare, load_local_predictor

class ForecastTests(unittest.TestCase):
    def test_comparison_equal_windows_and_no_lookahead(self):
        seen = []
        def stub(history, horizon):
            seen.append(history[:])
            return [history[-1]] * horizon
        result = compare([1,2,3,4,5,6], 'time-moe-50m', stub, min_train=3, horizon=2)
        self.assertEqual(seen, [[1,2,3],[1,2,3,4]])
        self.assertEqual(result['observations'], 4)
        self.assertEqual(result['metrics']['model'], result['metrics']['seasonal_naive'])
        self.assertEqual(result['metrics']['model']['mae'], 1.5)
    def test_seasonal_cycle(self):
        result = compare([1,2]*5, 'timer-base-84m', lambda h,n:[h[-2+i%2] for i in range(n)], min_train=4, horizon=3, season=2)
        self.assertEqual(result['metrics']['model']['mae'], 0)
        self.assertEqual(result['metrics']['seasonal_naive']['rmse'], 0)
    def test_reject_invalid_input_and_output(self):
        for vals in ([1,math.nan], [True,2], [1]):
            with self.assertRaises(ValueError): forecast('time-moe-50m', vals, 1, predictor=lambda h,n:[1])
        with self.assertRaises(ValueError): forecast('unknown', [1,2], 1, predictor=lambda h,n:[1])
        with self.assertRaises(ValueError): forecast('time-moe-50m', [1,2], 1, predictor=lambda h,n:[math.inf])
        with self.assertRaises(ValueError): forecast('time-moe-50m', [1,2], 0, predictor=lambda h,n:[])
    def test_no_unreviewed_checkpoint_load(self):
        with self.assertRaises(ValueError): load_local_predictor('.', reviewed_custom_code=False)
    def test_wrong_checkpoint_hash_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d, "config.json").write_text("{}")
            with self.assertRaisesRegex(ValueError, "hash mismatch"):
                load_local_predictor(d, model="time-moe-50m", reviewed_custom_code=True)
    def test_context_limit(self):
        with self.assertRaises(ValueError): forecast('time-moe-50m', [1]*4096, 1, predictor=lambda h,n:[1])

if __name__ == '__main__': unittest.main()
