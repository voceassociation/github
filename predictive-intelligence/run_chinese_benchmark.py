"""Reproducible CPU smoke pilot on a synthetic, regularly sampled signal."""
import argparse
import json
import math
import platform
import random
import statistics
import time
from pathlib import Path

from adaptive_forecast import evaluate
from chinese_forecasters import forecast, load_local_predictor


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--models-dir', required=True, type=Path)
    ap.add_argument('--reviewed-custom-code', action='store_true')
    ap.add_argument('--scenario', choices=['trend-seasonal','regime-shift'], default='trend-seasonal')
    args = ap.parse_args()
    if not args.reviewed_custom_code:
        ap.error('Explicit reviewed local code authorization required')
    import torch, transformers
    torch.set_num_threads(2)
    torch.manual_seed(20261230)
    specs = {'time-moe-50m':'TimeMoE-50M','timer-base-84m':'timer-base-84m'}
    rng = random.Random(20261230)
    values = [30+0.12*i+4*math.sin(i*math.tau/24)+rng.gauss(0,0.5) for i in range(160)]
    if args.scenario == 'regime-shift':
        values = [v + (12 if i >= 144 else 0) for i,v in enumerate(values)]
    timings = {name:[] for name in specs}
    loaded = {}
    for name, folder in specs.items():
        start=time.perf_counter()
        predict = load_local_predictor(args.models_dir/folder, model=name, reviewed_custom_code=True)
        loaded[name] = round((time.perf_counter()-start)*1000,3)
        def make_fn(model_id, fn):
            def run(history):
                start=time.perf_counter()
                prediction = forecast(model_id,history,1,predictor=fn)[0]
                timings[model_id].append((time.perf_counter()-start)*1000)
                return prediction
            return run
        specs[name] = make_fn(name,predict)
    # The 24-lag seasonal reference is known from the synthetic generator.
    # Trend and persistence remain inexpensive competing experts.
    specs.update({'last-value':lambda h:h[-1], 'linear-trend':lambda h:2*h[-1]-h[-2]})
    out=evaluate(values,specs,min_train=128,season=24,calibration=8,window=24)
    trace=out.pop('trace')
    models={}
    for name in ['time-moe-50m','timer-base-84m','last-value','linear-trend']:
        residuals=[t['experts'][name]-t['actual'] for t in trace if name in t['experts']]
        item={'n':len(residuals),'mae':statistics.mean(map(abs,residuals)) if residuals else None,
              'rmse':math.sqrt(statistics.mean(e*e for e in residuals)) if residuals else None,
              'selections':sum(t['expert']==name for t in trace)}
        if name in timings:
            item.update({'load_ms':loaded[name],'inference_calls':len(timings[name]),'median_inference_ms':statistics.median(timings[name]) if timings[name] else None})
        models[name]=item
    print(json.dumps({'scope':'local CPU synthetic one-step smoke pilot, no clinical or real-world validation','seed':20261230,'scenario':args.scenario,'series_length':len(values),'python':platform.python_version(),'torch':torch.__version__,'transformers':transformers.__version__,'cpu_threads':torch.get_num_threads(),'models':models,'seasonal_selections':sum(t['expert']=='seasonal-naive' for t in trace),**out},indent=2),flush=True)
    if out['quarantined']: raise SystemExit('One or more experts failed; pilot incomplete')

if __name__=='__main__': main()
