import unittest
from adaptive_forecast import evaluate

class AdaptiveTest(unittest.TestCase):
    def test_trend_learns_and_improves(self):
        vals = list(range(60))
        out = evaluate(vals,{'trend':lambda h:2*h[-1]-h[-2]},min_train=12,calibration=4)
        self.assertEqual(out['policy']['mae'],0)
        self.assertEqual(out['baseline']['mae'],1)
        self.assertEqual(out['empirical_coverage'],1)
    def test_future_cannot_change_decision(self):
        a=list(range(60));b=a[:40]+[100]*20
        kw=dict(min_train=12,calibration=4)
        fn={'trend':lambda h:2*h[-1]-h[-2]}
        x,y=evaluate(a,fn,**kw),evaluate(b,fn,**kw)
        for t,u in zip(x['trace'],y['trace']):
            if t['origin'] >40: break
            for field in ('expert','forecast','lower','upper'):
                self.assertEqual(t[field],u[field])
    def test_bad_expert_quarantined(self):
        out=evaluate(list(range(50)),{'bad':lambda h:float('nan')},min_train=8,calibration=4)
        self.assertEqual(out['quarantined'],['bad'])
        self.assertEqual(out['policy'],out['baseline'])
    def test_invalid_inputs(self):
        with self.assertRaises(ValueError): evaluate([1]*20,{'x':lambda h:1},min_train=8,calibration=20)
if __name__=='__main__': unittest.main()
