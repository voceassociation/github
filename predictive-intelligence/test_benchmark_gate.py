import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from benchmark_gate import qualify
from pulse_forecast import longest_series, score_series


class GateTests(unittest.TestCase):
    def test_strongest_simple_references_and_incomplete_models(self):
        r={'observations':24,'baseline':{'mae':10,'rmse':12},'quarantined':['bad'],
           'model_scores':{'median-8':{'n':24,'mae':8,'rmse':11},'median-3':{'n':24,'mae':9,'rmse':9},
                           'ema-8':{'n':24,'mae':10,'rmse':10},'candidate':{'n':24,'mae':7,'rmse':8},
                           'partial':{'n':23,'mae':1,'rmse':1},'bad':{'n':24,'mae':0,'rmse':0},
                           'mae_only':{'n':24,'mae':7,'rmse':9.1}}}
        v=qualify(r,['candidate','partial','bad','mae_only'])
        self.assertEqual(v['simple_reference'],{'mae':8,'rmse':9})
        self.assertEqual(v['candidates']['candidate']['status'],'replicate-in-shadow')
        self.assertEqual(v['candidates']['partial']['status'],'incomplete-or-quarantined')
        self.assertEqual(v['candidates']['bad']['status'],'incomplete-or-quarantined')
        self.assertEqual(v['candidates']['mae_only']['status'],'keep-simple-reference')
        self.assertFalse(v['promotion_authorized'])

    def test_constant_zero_reference_and_missing(self):
        r=score_series([20.0]*128, {'time-moe-50m':lambda h,n:[20.0]*n})
        self.assertEqual(r['benchmark_gate']['candidates']['time-moe-50m']['status'],'keep-simple-reference')
        self.assertEqual(r['model_inference_calls'],32)
        r['model_scores']['median-8']['n']=23
        self.assertEqual(qualify(r,[])['status'],'insufficient-comparable-evidence')

    def test_gap_invalid_lag_and_bound(self):
        rows=[{'slot':i,'lag_ms':lag,'services':[{'id':'voce-web','verified':True,'latency_ms':v}]}
              for i,(lag,v) in enumerate([(0,12),(float('nan'),20),(0,13),(0,14),(0,1e9)])]
        self.assertEqual([p[0] for p in longest_series({'interval_seconds':2,'rows':rows},'voce-web')],[2,3])
        with self.assertRaises(ValueError):longest_series({'interval_seconds':2,'rows':rows*30},'voce-web')

    def test_baseline_cli_no_model_runtime(self):
        rows=[{'slot':i,'lag_ms':0,'services':[{'id':s,'verified':True,'latency_ms':20+i%4}
                 for s in ('voce-web','voce-public-mcp')]} for i in range(128)]
        with tempfile.TemporaryDirectory() as d:
            inp=Path(d)/'input.json'; out=Path(d)/'out.json'
            inp.write_text(json.dumps({'interval_seconds':2,'requested_slots':128,'rows':rows}))
            proc=subprocess.run([sys.executable,'-S',str(Path(__file__).with_name('pulse_forecast.py')),
                                 '--baseline-only','--input',str(inp),'--output',str(out)],capture_output=True,text=True)
            self.assertEqual(proc.returncode,0,proc.stderr)
            result=json.loads(out.read_text())
            self.assertEqual(result['mode'],'baseline-only')
            self.assertNotIn('torch',result)
            for series in result['results'].values():
                self.assertEqual(series['status'],'EXECUTED')
                self.assertEqual(series['observations'],24)
                self.assertEqual(series['model_inference_calls'],0)
                self.assertEqual(series['benchmark_gate']['additional_model_calls'],0)
                self.assertFalse(series['benchmark_gate']['promotion_authorized'])
            invalid=subprocess.run([sys.executable,'-S',str(Path(__file__).with_name('pulse_forecast.py')),
                                    '--baseline-only','--models-dir',d,'--input',str(inp),'--output',str(out)],capture_output=True)
            self.assertNotEqual(invalid.returncode,0)


if __name__=='__main__':unittest.main()
