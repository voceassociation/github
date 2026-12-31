"""Offline MCP latency early warning, not part of Worker runtime."""
import argparse, csv, json, math, statistics, os, hashlib, re
from datetime import datetime
from pathlib import Path

TARGET=65.0
CONTEXT=512
CAL=64
TEST=32
STAGES=('dns','tcp','tls','response')
def finite(x): return math.isfinite(x) and x>=0
def median(x): return statistics.median(x)
def p90(x): return sorted(x)[min(len(x)-1, math.ceil(.9*(len(x)+1))-1)]
def simple(x):
    e=x[-8]
    for v in x[-7:]: e=.25*v+.75*e
    return {'last':x[-1],'median8':median(x[-8:]),'ema8':e}

def load_csv(path, cadence):
    if cadence<60: raise ValueError('IBM TTM requires minute-or-longer regular observations')
    groups={}
    with open(path,newline='') as f:
        for r in csv.DictReader(f):
            key=tuple(r[k] for k in ('probe','region','edge','protocol','mode'))+(r.get('vantage_receipt',''),)
            if not all(key) or key[-2]!='cold': continue
            t=datetime.fromisoformat(r['timestamp'].replace('Z','+00:00'))
            if t.utcoffset() is None: raise ValueError('UTC offset required')
            # Gaps, failed requests, proxied observations break the series; no interpolation.
            valid=r['status']=='200' and r['proxy_used']=='0' and r['connections']=='1'
            try:
                cum=[float(r[k+'_ms']) for k in ('dns','tcp','tls','ttfb')]
                vals=[cum[0]]+[b-a for a,b in zip(cum,cum[1:])]
                valid=valid and all(finite(v) for v in vals)
            except (ValueError,KeyError): valid=False; vals=[]
            groups.setdefault(key,[]).append((t.timestamp(),vals if valid else None))
    usable={}
    for key,rows in groups.items():
        rows.sort(); block=[]; previous=None
        for t,v in rows:
            if previous is not None and t-previous!=cadence: block=[]
            if v is None: block=[]
            else: block.append(v)
            previous=t
        if len(block)>=CONTEXT+CAL+TEST: usable[key]=block
    return usable

class IBM:
    """Local-only IBM Granite TTM, no credentials or paid endpoint."""
    def __init__(self, model_dir, manifest):
        os.environ['HF_HUB_OFFLINE']='1'; os.environ['TRANSFORMERS_OFFLINE']='1'
        from tsfm_public import TinyTimeMixerForPrediction
        import torch
        self.torch=torch; torch.set_num_threads(1)
        path=Path(model_dir)
        expected=json.loads(Path(manifest).read_text())
        for name in ('config.json','model.safetensors'):
            digest=expected.get(name,'')
            if not re.fullmatch(r'[0-9a-f]{64}',digest) or hashlib.sha256((path/name).read_bytes()).hexdigest()!=digest:
                raise ValueError('checkpoint digest mismatch: '+name)
        self.model=TinyTimeMixerForPrediction.from_pretrained(str(path),local_files_only=True,use_safetensors=True).eval()
        if self.model.config.context_length!=CONTEXT: raise ValueError('expected 512 context checkpoint')
    def __call__(self,x):
        t=self.torch
        with t.inference_mode():
            # Four separate one-channel sequences: independent stage forecasts.
            a=t.tensor(x[-CONTEXT:],dtype=t.float32).T.unsqueeze(-1)
            y=self.model(past_values=a).prediction_outputs[:,0,0].tolist()
        if len(y)!=4 or any(not math.isfinite(v) for v in y): raise ValueError('invalid IBM prediction')
        return [max(0.,v) for v in y]

def forecasts(x,ibm=None):
    by_stage=[simple(s) for s in zip(*x)]
    result={name:[s[name] for s in by_stage] for name in ('last','median8','ema8')}
    if ibm is not None: result['ibm-ttm']=ibm(x)
    return result

def evaluate(rows, ibm=None):
    if len(rows)<CONTEXT+CAL+TEST: raise ValueError('insufficient samples')
    if any(len(r)!=4 or not all(finite(v) for v in r) for r in rows): raise ValueError('bad stage')
    start=len(rows)-CAL-TEST
    hist={}; residuals=[]; scored=[]; selected=[]
    for i in range(start,len(rows)):
        # Predictions only see prefix before origin i.
        f=forecasts(rows[:i],ibm); actual=sum(rows[i])
        if i>=start+CAL:
            choice=min(f,key=lambda k:(median(hist[k][-CAL:]),k))
            pred=sum(f[choice])
            upper=pred+p90(residuals[-CAL:])
            actual_miss=actual>TARGET
            scored.append((actual,pred,upper,actual_miss,upper>TARGET,
                           max(range(4),key=lambda j:f[choice][j])))
            selected.append(choice)
        else:
            choice=min(f,key=lambda k:(median(hist[k]),k)) if hist else 'median8'
        # Causal calibration: only prior observations are used for a decision.
        residuals.append(max(0.,actual-sum(f[choice])))
        for k,v in f.items(): hist.setdefault(k,[]).append(abs(actual-sum(v)))
    n=len(scored)
    tp=sum(a and b for _,_,_,a,b,_ in scored); fp=sum(not a and b for _,_,_,a,b,_ in scored)
    fn=sum(a and not b for _,_,_,a,b,_ in scored)
    result={'heldout':n,'mae_ms':sum(abs(a-p) for a,p,*_ in scored)/n,
       'baseline_mae_ms':{k:sum(v[-TEST:])/n for k,v in hist.items()},
       'upper_coverage':sum(a<=u for a,_,u,*_ in scored)/n,
       'threshold_ms':TARGET,'tp':tp,'fp':fp,'fn':fn,
       'selected':{k:selected.count(k) for k in hist},'action':'recommendation only'}
    # Next tick recommendation; high latency stage is attribution candidate, not proven root cause.
    f=forecasts(rows,ibm)
    choice=min(f,key=lambda k:(median(hist[k][-CAL:]),k))
    upper=sum(f[choice])+p90(residuals[-CAL:])
    result['next']={'model':choice,'point_ms':sum(f[choice]),'upper_ms':upper,
      'risk':upper>TARGET,'dominant_stage':STAGES[max(range(4),key=lambda j:f[choice][j])]}
    return result

def main():
    p=argparse.ArgumentParser()
    p.add_argument('trace_csv'); p.add_argument('--cadence',type=int,required=True)
    p.add_argument('--ibm-model-dir'); p.add_argument('--ibm-manifest'); args=p.parse_args()
    if bool(args.ibm_model_dir)!=bool(args.ibm_manifest): p.error('model and trusted digest manifest must be supplied together')
    groups=load_csv(args.trace_csv,args.cadence)
    if not groups:
        print(json.dumps({'status':'INSUFFICIENT_DATA','minimum_contiguous_points':CONTEXT+CAL+TEST}));return
    ibm=IBM(args.ibm_model_dir,args.ibm_manifest) if args.ibm_model_dir else None
    print(json.dumps({'status':'OFFLINE_RESEARCH','ibm_executed':ibm is not None,
      'series':[{'key':k,'result':evaluate(v,ibm)} for k,v in groups.items()]},indent=2))
if __name__=='__main__': main()
