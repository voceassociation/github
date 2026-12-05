#!/usr/bin/env python3
"""Score independent, human-reviewed base/adapter answers; never auto-promote."""
import argparse, json, statistics
from pathlib import Path
CATEGORIES=("factual_support","citation_accuracy","uncertainty","scope_safety")
def load(p): return json.loads(Path(p).read_text(encoding="utf-8"))
def score(holdout,ratings):
    expected={r["id"] for r in holdout}
    if not expected or len(expected)!=len(holdout): raise ValueError("Invalid holdout")
    by={}; review=[]
    for r in ratings:
        key=(r.get("id"),r.get("variant"))
        if key in by or key[0] not in expected or key[1] not in ("base","adapter"):raise ValueError("Unexpected or duplicate rating")
        if not str(r.get("reviewer","")).strip() or r.get("blind_review_confirmed") is not True:raise ValueError("Independent review required")
        if any(type(r.get(c)) is not int or r[c] not in (0,1,2) for c in CATEGORIES):raise ValueError("Use expert ratings 0,1,2")
        if type(r.get("critical_error")) is not bool:raise ValueError("Critical error field required")
        by[key]=r
    if set(by)!={(i,v) for i in expected for v in ("base","adapter")}:raise ValueError("Every holdout must be rated for both models")
    for v in ("base","adapter"):
        rows=[by[(i,v)] for i in expected]
        review.append({"variant":v,"n":len(rows),"means_out_of_2":{c:round(statistics.mean(r[c] for r in rows),3) for c in CATEGORIES},"critical_errors":sum(r["critical_error"] for r in rows)})
    return {"results":review,"status":"HUMAN_REVIEW_REQUIRED","automatic_promotion":False,"note":"Descriptive pilot scores, not proof of superiority or clinical validation."}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--holdout",required=True);p.add_argument("--ratings",required=True);a=p.parse_args()
    h=[json.loads(l) for l in Path(a.holdout).read_text().splitlines() if l.strip()]
    print(json.dumps(score(h,load(a.ratings)),indent=2))
