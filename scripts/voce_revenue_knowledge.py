#!/usr/bin/env python3
"""VOCE Revenue Knowledge: reuse canonical citation index and verified LinkedIn archive.
Owner-authorised internal research pilot; do not republish the corpus or personal data.
Input procurement JSON optional, output aggregate evidence by default.
"""
import argparse, collections, hashlib, json, re, unicodedata, importlib.util
from pathlib import Path
from urllib.parse import urlparse
ROOT=Path(__file__).resolve().parents[1]
TOPICS={
 "predictive-health":("oncology","oncologie","oncologia","cancer","screening","depistage","diagnostic","genomic","genomique","predictive health","medecine predictive"),
 "longevity":("longevity","longevite","longevita","ageing","aging","mitochondria","mitochondrie"),
 "robotics":("robotics","robotique","robotica","exoskeleton","exosquelette","rehabilitation"),
 "ai-compute":("artificial intelligence","intelligence artificielle","intelligenza artificiale","gpu","cpu","qwen","agentic","post saas","compute"),
 "quantum":("quantum","quantique","quantistico","qpu","qubo","qaoa"),
 "materials":("construction materials","materiaux","materiali","cement","ciment","concrete","beton","low carbon"),
 "real-estate":("real estate","immobilier","immobiliare","property","urban planning"),
}
def norm(value):
    s=unicodedata.normalize("NFKD",str(value)).casefold()
    return " "+re.sub(r"[^a-z0-9]+"," ","".join(c for c in s if not unicodedata.combining(c)))+" "
def tags(value):
    s=norm(value)
    return {k for k,terms in TOPICS.items() if any(" "+t+" " in s for t in terms)}
def load_index():
    p=ROOT/"data/mcp-public-index.json"
    raw=p.read_bytes()
    index=json.loads(raw); unique={}
    for x in index["records"]:
        url=x.get("url",""); u=urlparse(url)
        if u.scheme!="https" or u.netloc!="voce.life" or not x.get("id") or not x.get("title"):
            continue
        unique[x["id"]]={"id":x["id"],"url":url,"tags":tags(x["title"]+" "+x.get("keywords",""))}
    return unique,hashlib.sha256(raw).hexdigest()
def linkedin_count():
    p=ROOT/"scripts/build-linkedin-syndication-queue.py"
    spec=importlib.util.spec_from_file_location("voce_verified_linkedin",p)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    ids=set()
    with (ROOT/"data/corpus.ndjson").open(encoding="utf-8") as f:
        for line in f:
            if line.strip():
                post=mod.valid_original(json.loads(line))
                if post:ids.add(post["id"])
    return len(ids)
def match(notice, index):
    wanted=tags(notice.get("title",""))
    if not wanted:return []
    rows=[(len(wanted&r["tags"]),r["id"]) for r in index.values() if wanted&r["tags"]]
    return [i for _,i in sorted(rows,key=lambda x:(-x[0],x[1]))[:5]]
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--radar-json",type=Path,help="Private/local output of authorised Radar; aggregate counts only")
    a=ap.parse_args()
    index,digest=load_index()
    by_topic=collections.Counter(t for r in index.values() for t in r["tags"])
    fixtures=[{"title":"Quantum computing QPU optimisation"},{"title":"Robotics rehabilitation equipment"},{"title":"Unrelated stationery"}]
    fixture_hits=[len(match(n,index)) for n in fixtures]
    assert fixture_hits[0]>0 and fixture_hits[1]>0 and fixture_hits[2]==0
    radar_matches=None
    if a.radar_json:
        raw=json.loads(a.radar_json.read_text(encoding="utf-8"))
        notices=[n for source in raw["sources"] for n in source.get("records",[]) if isinstance(n,dict)]
        radar_matches={"input_records":len(notices),"topic_matches":sum(bool(match(n,index)) for n in notices),"status":"candidate_only_requires_human_review"}
    print(json.dumps({"schema":"voce.revenue.knowledge.v1","index_sha256":digest,
      "unique_citation_ids":len(index),"verified_linkedin_original_ids":linkedin_count(),
      "tagged_citation_ids":sum(bool(r["tags"]) for r in index.values()),"topic_counts_overlap":dict(by_topic),
      "synthetic_fixture_matches":fixture_hits,"radar":radar_matches,
      "commercial_qualification":"not_verified","external_dispatches":0,"personal_contact_collection":0},indent=2))
if __name__=="__main__":main()
