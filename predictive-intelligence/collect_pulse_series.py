"""Bounded, fixed-cadence observations using the repository's Pulse probes."""
import argparse
import concurrent.futures
import datetime as dt
import importlib.util
import json
import math
import time
from pathlib import Path

SERVICES = ({'id':'voce-web','url':'https://voce.life','probe':'http'},
            {'id':'voce-public-mcp','url':'https://voce.life/mcp','probe':'mcp_initialize'})


def collect(probe, count=128, interval=2.0, *, clock=time.monotonic, sleep=time.sleep):
    if type(count) is not int or not 1 <= count <= 144 or not 1 <= interval <= 10:
        raise ValueError('Unbounded observation request')
    epoch=clock(); rows=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        for i in range(count):
            due=epoch+i*interval
            lag=clock()-due
            if lag<0: sleep(-lag)
            lag_ms=round(max(0,clock()-due)*1000,2)
            row={'slot':i,'utc':dt.datetime.now(dt.timezone.utc).isoformat(),'lag_ms':lag_ms,'services':[]}
            # Never catch up by bursting probes; missed deadline leaves a gap.
            if lag_ms <= interval*250:
                for service,result in zip(SERVICES,pool.map(probe,SERVICES)):
                    elapsed=result.get('latency_ms')
                    if not isinstance(elapsed,(int,float)) or isinstance(elapsed,bool) or not math.isfinite(elapsed): elapsed=None
                    row['services'].append({'id':service['id'],'verified':result.get('verified') is True,
                        'http_status':result.get('http_status'),'failure':result.get('failure'),
                        'latency_ms':elapsed,'edge':result.get('edge',{})})
            rows.append(row)
    return {'scope':'single runner, fresh public Pulse HTTP and MCP initialize observations; no geographic/SLA claim',
            'interval_seconds':interval,'requested_slots':count,'rows':rows}


def main():
    ap=argparse.ArgumentParser();ap.add_argument('--output',required=True,type=Path)
    ap.add_argument('--count',type=int,default=128);ap.add_argument('--interval',type=float,default=2.0)
    ap.add_argument('--pulse-source',type=Path,default=Path(__file__).resolve().parent.parent/'pulse'/'check.py')
    args=ap.parse_args()
    spec=importlib.util.spec_from_file_location('voce_pulse_probe',args.pulse_source)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    report=collect(module.check_service,args.count,args.interval)
    args.output.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({'requested':args.count,'collected':sum(bool(r['services']) for r in report['rows']),
        'verified':{s['id']:sum(any(v['id']==s['id'] and v['verified'] for v in r['services']) for r in report['rows']) for s in SERVICES}}))

if __name__=='__main__':main()
