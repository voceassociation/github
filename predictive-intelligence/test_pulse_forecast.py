import unittest
from pulse_forecast import longest_series,score_series
from collect_pulse_series import collect

class PulseTests(unittest.TestCase):
    def test_gaps_missing_and_failures_are_not_imputed(self):
        def row(i,v,verified=True,lag=0):return {'slot':i,'lag_ms':lag,'services':[{'id':'voce-web','latency_ms':v,'verified':verified,'edge':{}}]}
        report={'interval_seconds':2,'rows':[row(0,10),row(1,20,False),row(2,30),row(3,40),row(5,50),row(6,60,lag=800)]}
        self.assertEqual([x[:2] for x in longest_series(report,'voce-web')],[(2,30),(3,40)])
    def test_collector_bound(self):
        with self.assertRaises(ValueError):collect(lambda s:{},145)
    def test_real_scoring_contract(self):
        # Stub predictors cause no downloads or network. Causal constant signal.
        out=score_series([20.0]*120,{'time-moe-50m':lambda h,n:[20.0]*n,'timer-base-84m':lambda h,n:[20.0]*n})
        self.assertEqual(out['observations'],16)
        self.assertEqual(out['model_scores']['time-moe-50m']['inference_calls'],24)
        self.assertEqual(out['model_scores']['timer-base-84m']['mae'],0)
        self.assertFalse(out['policy_beats_best_simple'])
        self.assertEqual(out['quarantined'],[])
        self.assertEqual(out['compact_shadow']['observations'],16)
        self.assertAlmostEqual(out['compact_shadow']['mae'],0)
        self.assertFalse(out['compact_shadow']['promotion_authorized'])
        self.assertEqual(out['compact_shadow']['model_inference_calls'],0)

if __name__=='__main__':unittest.main()
