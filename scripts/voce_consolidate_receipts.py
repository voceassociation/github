"""Read-only evidence consolidation. Inputs: extracted receipt JSONL files."""
import argparse, hashlib, json
from pathlib import Path
from collections import Counter
def audit(reg, paths):
    expected={c["id"]+"--"+p for c in reg["cohorts"] for p in reg["profileIds"]}
    if len(expected)!=800: raise ValueError("registry cardinality")
    accepted=set(); seen=set(); rejected=Counter(); observed=set()
    for path in paths:
        for line in path.read_text().splitlines():
            try:
                r=json.loads(line)
                slot=r["slot"]; mission=r["mission"]; run=r["run"]
                if slot not in expected or not mission or not run: raise ValueError("identity")
                key=(run,slot,mission)
                if key in seen: continue
                seen.add(key); observed.add(slot)
                response=r.get("response","")
                if not isinstance(response,str) or hashlib.sha256(response.encode()).hexdigest()!=r.get("response_sha256"): raise ValueError("response integrity")
                first,_,rest=response.strip().partition("\n")
                if not (r.get("transport_pass") is True and r.get("format_pass") is True and first.strip()==mission and len(rest.strip())>=25): raise ValueError("format")
                accepted.add(slot)
            except (ValueError,KeyError,TypeError) as e: rejected[str(e)]+=1
    return {"registry":len(expected),"observed_slots":len(observed),"integrity_and_format_passed":len(accepted),"missing_or_unpassed":sorted(expected-accepted),"rejected_attempts":dict(rejected),"cohorts":dict(Counter(s.split("--",1)[0] for s in accepted)),"quality_review":"not assessed","persistent_workers":"not assessed","external_impact":"not assessed"}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("registry",type=Path);p.add_argument("receipts",nargs="+",type=Path);a=p.parse_args()
    print(json.dumps(audit(json.loads(a.registry.read_text()),a.receipts),indent=2))
