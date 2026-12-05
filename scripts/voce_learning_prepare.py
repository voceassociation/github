#!/usr/bin/env python3
"""Offline VOCE learning gate. No scraping, inference calls, or automatic training."""
import argparse, hashlib, json, re
from pathlib import Path
from urllib.parse import urlparse
def load(path): return json.loads(Path(path).read_text(encoding="utf-8"))
def canonical(url):
    u=urlparse(url)
    return u.scheme=="https" and u.netloc=="voce.life" and not u.query and not u.path.startswith("/art/")
def digest(data):
    return hashlib.sha256(json.dumps(data,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()).hexdigest()
def validate(rows):
    if not isinstance(rows,list): raise ValueError("Expected reviewed example array")
    ids=set(); questions=set(); groups={}; result={"train":[],"holdout":[]}
    for x in rows:
        if not isinstance(x,dict): raise ValueError("Invalid example")
        if x.get("status")!="approved" or x.get("rights_confirmed") is not True or x.get("no_personal_data") is not True or not str(x.get("reviewed_by","")).strip() or not re.fullmatch(r"\d{4}-\d{2}-\d{2}",str(x.get("reviewed_on",""))):
            raise ValueError("Explicit reviewer, rights and privacy confirmation required")
        if x.get("purpose")!="voce-supervised-adaptation": raise ValueError("Training authorization missing")
        q=x.get("question"); a=x.get("answer"); group=x.get("group"); split=x.get("split"); rid=x.get("id")
        if not all(isinstance(s,str) and s.strip() for s in (q,a,group,rid)): raise ValueError("Missing question, answer, group or ID")
        if len(q)>1500 or len(a)>6000 or split not in result: raise ValueError("Invalid size or split")
        if rid in ids or digest(" ".join(q.casefold().split())) in questions: raise ValueError("Duplicate record or question")
        ids.add(rid);questions.add(digest(" ".join(q.casefold().split())))
        if group in groups and groups[group]!=split: raise ValueError("Topic-group leakage across train/holdout")
        groups[group]=split
        sources=x.get("sources")
        if not isinstance(sources,list) or not 1<=len(sources)<=8 or not all(isinstance(s,str) and canonical(s) for s in sources): raise ValueError("Canonical public VOCE citations required")
        if not all(s in a for s in sources): raise ValueError("Approved answer must contain its cited URLs")
        result[split].append({"id":rid,"group":group,"messages":[{"role":"system","content":"VOCE research assistant. Provide source-grounded documentary analysis, cite canonical sources, state uncertainty. No patient data, medical diagnosis, treatment, legal advice or claims of certification."},{"role":"user","content":q},{"role":"assistant","content":a}],"sources":sources})
    return result
def prepare(source,destination):
    rows=load(source); data=validate(rows)
    # Minimum smoke-test volume only, not a quality or statistical sufficiency claim.
    if len(data["train"])<20 or len(data["holdout"])<8: raise ValueError("At least 20 reviewed training and 8 independent holdout examples for a pilot; larger expert-designed sets needed for claims")
    if len({x["group"] for x in data["train"]})<3 or len({x["group"] for x in data["holdout"]})<2: raise ValueError("Need distinct training and holdout groups")
    out=Path(destination).resolve()
    root=Path(__file__).resolve().parents[1]
    if out==root or root in out.parents: raise ValueError("Keep approved training data outside the public repository")
    out.mkdir(parents=True,exist_ok=False)
    for name,items in data.items(): (out/(name+".jsonl")).write_text("".join(json.dumps(x,ensure_ascii=False)+"\n" for x in items),encoding="utf-8")
    manifest={"schema":1,"reviewed_input_sha256":digest(rows),"train":len(data["train"]),"holdout":len(data["holdout"]),"dataset_sha256":{n:digest(r) for n,r in data.items()},"purpose":"voce-supervised-adaptation","automatic_promotion":False}
    (out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    return manifest
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--approved-examples",required=True);p.add_argument("--output",required=True)
    a=p.parse_args();print(json.dumps(prepare(a.approved_examples,a.output),indent=2))
