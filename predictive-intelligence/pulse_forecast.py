"""Compare real Pulse series forecasts. Fail closed on gaps and short context."""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import statistics
import time

from adaptive_forecast import evaluate
from compact_policy import replay as compact_replay
from chinese_forecasters import forecast, load_local_predictor

IDS=('voce-web','voce-public-mcp')
MIN_CONTEXT=96  # Timer requires a full 96-point input patch, no padding or imputation.
CALIBRATION=8
MIN_EVALUATION=16


def longest_series(report, service):
    interval=report['interval_seconds']
    if not isinstance(interval,(int,float)) or isinstance(interval,bool) or not 1<=interval<=10:
        raise ValueError('Invalid interval')
    best=[]; segment=[]; previous=None
    for row in report['rows']:
        slot=row['slot']; values=[v for v in row['services'] if v['id']==service]
        if previous is not None and slot != previous+1: segment=[]
        previous=slot
        if len(values)!=1 or row['lag_ms']>250*interval:
            segment=[]; continue
        item=values[0]; number=item.get('latency_ms')
        if item.get('verified') is not True or type(number) not in (int,float) or not math.isfinite(number) or number<0:
            segment=[];continue
        segment.append((slot,number,item.get('edge',{}).get('cloudflare_edge_code')))
        if len(segment)>len(best):best=segment[:]
    return best


def score_series(data, models):
    calls={name:[] for name in models}
    experts={}
    for name,fn in models.items():
        def wrap(n,p):
            def invoke(history):
                start=time.perf_counter();value=forecast(n,history,1,predictor=p)[0]
                calls[n].append((time.perf_counter()-start)*1000)
                return max(0,value)
            return invoke
        experts[name]=wrap(name,fn)
    # Robust simple competitors; selection uses past errors exclusively.
    experts['median-8']=lambda h:statistics.median(h[-8:])
    experts['median-3']=lambda h:statistics.median(h[-3:])
    experts['ema-8']=lambda h:sum(v*0.3*0.7**i for i,v in enumerate(reversed(h[-8:])))/(1-0.7**8)
    result=evaluate(data,experts,min_train=MIN_CONTEXT,calibration=CALIBRATION,window=16,season=1)
    trace=result.pop('trace'); result['reference']='last-value'; result['model_scores']={}
    for name in experts:
        delta=[t['experts'][name]-t['actual'] for t in trace if name in t['experts']]
        score={'n':len(delta),'mae':statistics.mean(map(abs,delta)) if delta else None,
            'rmse':math.sqrt(statistics.mean(x*x for x in delta)) if delta else None,
            'selections':sum(t['expert']==name for t in trace)}
        if name in calls:score.update(inference_calls=len(calls[name]),median_inference_ms=statistics.median(calls[name]) if calls[name] else None)
        result['model_scores'][name]=score
    result['reference_selections']=sum(t['expert']=='seasonal-naive' for t in trace)
    # Use the same set of completed origins for all eligible models. Abstain
    # on operational superiority if the policy did not beat the strongest baseline.
    baseline_scores=[result['baseline']['mae']]+[result['model_scores'][name]['mae'] for name in ('median-3','median-8','ema-8')]
    result['best_simple_mae']=min(baseline_scores)
    result['policy_beats_best_simple']=result['policy']['mae']<result['best_simple_mae']
    # Evaluate a lightweight candidate in shadow, on the same completed origins.
    # Its result never changes selection, quarantines, thresholds or traffic.
    try:
        compact=compact_replay(data,min_context=MIN_CONTEXT,calibration=CALIBRATION)
        compact.pop('trace')
        compact['beats_current_policy']=compact['mae']<result['policy']['mae']
        compact['beats_best_simple']=compact['mae']<result['best_simple_mae']
        compact['promotion_authorized']=False
        result['compact_shadow']=compact
    except ValueError:
        result['compact_shadow']={'status':'insufficient-or-invalid-input','promotion_authorized':False}
    result['next_action']='research-only; do not change traffic or alert thresholds'
    return result


def main():
    ap=argparse.ArgumentParser();ap.add_argument('--input',required=True,type=Path);ap.add_argument('--output',required=True,type=Path)
    ap.add_argument('--models-dir',required=True,type=Path);ap.add_argument('--reviewed-custom-code',action='store_true');args=ap.parse_args()
    if not args.reviewed_custom_code:ap.error('Explicit reviewed custom code opt-in required')
    import torch,transformers
    torch.set_num_threads(2);torch.manual_seed(20261230)
    raw=args.input.read_bytes();report=json.loads(raw);output={'scope':'real public Pulse observations from a single runner; research only','dataset_sha256':hashlib.sha256(raw).hexdigest(),'interval_seconds':report['interval_seconds'],'source_slots':report['requested_slots'],'torch':torch.__version__,'transformers':transformers.__version__,'results':{}}
    names={'time-moe-50m':'TimeMoE-50M','timer-base-84m':'timer-base-84m'}
    models={}; status=0
    segments={id:longest_series(report,id) for id in IDS}
    if any(len(s)>=MIN_CONTEXT+CALIBRATION+MIN_EVALUATION for s in segments.values()):
        models={n:load_local_predictor(args.models_dir/f,model=n,reviewed_custom_code=True) for n,f in names.items()}
    for id,segment in segments.items():
        record={'usable_contiguous_points':len(segment),'edges':dict(Counter(str(x[2]) for x in segment))}
        if len(segment)<MIN_CONTEXT+CALIBRATION+MIN_EVALUATION:
            record['status']='INSUFFICIENT_CONTIGUOUS_DATA';status=1
        else:
            record.update(score_series([x[1] for x in segment],models));record.update(first_slot=segment[0][0],last_slot=segment[-1][0],status='MODEL_FAILURE' if record['quarantined'] else 'EXECUTED')
            if record['quarantined']:status=1
        output['results'][id]=record
    args.output.write_text(json.dumps(output,indent=2)+'\n');print(json.dumps(output,indent=2));raise SystemExit(status)

if __name__=='__main__':main()
