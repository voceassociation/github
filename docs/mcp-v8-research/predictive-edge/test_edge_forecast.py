import unittest, random, tempfile, csv
from datetime import datetime,timezone,timedelta
from pathlib import Path
from edge_forecast import *
class Test(unittest.TestCase):
    def synthetic(self):
        rng=random.Random(20)
        return [[2,8,20+(18 if i%60>=45 else 0)+rng.random()*5,16+rng.random()*9] for i in range(608)]
    def test_holdout(self):
        r=evaluate(self.synthetic()); self.assertEqual(r['heldout'],32)
        self.assertEqual(sum(r['selected'].values()),32)
        self.assertGreaterEqual(r['upper_coverage'],0); self.assertLessEqual(r['upper_coverage'],1)
    def test_constant(self):
        r=evaluate([[1,2,3,4]]*608);self.assertEqual(r['mae_ms'],0)
        self.assertFalse(r['next']['risk']);self.assertEqual(r['upper_coverage'],1)
    def test_above_threshold(self):
        r=evaluate([[3,14,30,25]]*608);self.assertEqual(r['tp'],32)
        self.assertTrue(r['next']['risk'])
    def test_bad(self):
        with self.assertRaises(ValueError):evaluate([[1,2,3,4]]*607)
        with self.assertRaises(ValueError):evaluate([[1,2,float('nan'),4]]*608)
    def test_cadence(self):
        with self.assertRaises(ValueError):load_csv('no-file',2)
    def test_mock_adapter(self):
        r=evaluate(self.synthetic(),lambda x:x[-1])
        self.assertIn('ibm-ttm',r['baseline_mae_ms'])
    def test_gaps_proxy(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'x.csv'
            fields='probe region edge protocol mode vantage_receipt timestamp status proxy_used connections dns_ms tcp_ms tls_ms ttfb_ms'.split()
            def write(proxy_at):
                with p.open('w',newline='') as f:
                    w=csv.writer(f);w.writerow(fields)
                    for i in range(608):
                        t=datetime(2026,1,1,tzinfo=timezone.utc)+timedelta(minutes=i)
                        w.writerow(['p','region','edge','h2','cold','receipt',t.isoformat(),200,int(i==proxy_at),1,1,3,5,10])
            write(-1);self.assertEqual(len(load_csv(p,60)),1)
            write(1);self.assertEqual(len(load_csv(p,60)),0)
if __name__=='__main__':unittest.main()
