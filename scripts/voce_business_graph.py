#!/usr/bin/env python3
"""VOCE business graph pilot: public GLEIF organisations only, no personal data.
Outputs aggregate evidence, not leads; optional local private CRM staging CSV.
No live CRM writes, no scraping, no messages."""
import argparse
import csv
import datetime as dt
import json
import urllib.request
import urllib.parse
from pathlib import Path

BASE="https://api.gleif.org/api/v1/lei-records"
COUNTRIES=("US","CA","JP","KR","SG","IN","CN","TW","FR","IT","AE","SA","QA","KW","BH","OM","BR","MX","CL","ZA","KE","MA","AU","NZ")
def fetch(country):
    params=urllib.parse.urlencode({"filter[entity.legalAddress.country]":country,"page[size]":10})
    req=urllib.request.Request(BASE+"?"+params,headers={"Accept":"application/vnd.api+json","User-Agent":"VOCE-BusinessGraph/0.1"})
    with urllib.request.urlopen(req,timeout=15) as r:
        raw=r.read(2_000_001)
    if len(raw)>2_000_000: raise ValueError("size limit")
    obj=json.loads(raw)
    return obj["data"],obj.get("meta",{}).get("pagination",{}).get("total")
def normalize(item,country):
    a=item["attributes"]; e=a["entity"]; reg=a["registration"]
    lei=a.get("lei") or item["id"]
    if len(lei)!=20 or e.get("legalAddress",{}).get("country")!=country:
        return None
    if e.get("category")=="SOLE_PROPRIETOR" or e.get("legalForm",{}).get("id") in ("8888","9999"):
        return None
    if e.get("status")!="ACTIVE" or reg.get("status")!="ISSUED":
        return None
    name=e.get("legalName",{}).get("name")
    if not name: return None
    return {"lei":lei,"company":name,"country":country,"entity_status":e["status"],
            "registration_status":reg["status"],"source":BASE+"/"+lei,
            "source_license":"CC0","observed_at":dt.datetime.now(dt.timezone.utc).isoformat(),
            "last_update":reg.get("lastUpdateDate"),"crm_stage":"review_required"}
def run(countries):
    records={}; receipts=[]
    for country in countries:
        try:
            items,total=fetch(country)
            accepted=0
            for item in items:
                rec=normalize(item,country)
                if rec and rec["lei"] not in records:
                    records[rec["lei"]]=rec
                    accepted+=1
            receipts.append({"country":country,"status":"sample_fetched","sample":len(items),"eligible_unique":accepted,"provider_reported_total":total})
        except Exception as exc:
            receipts.append({"country":country,"status":"error","error_type":type(exc).__name__})
    return list(records.values()),receipts
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--countries",nargs="+",choices=COUNTRIES,default=["US","CA","JP","FR","BR","ZA","AU","CN","TW","KR","SG","IN","AE","SA","QA","KW","BH","OM"])
    p.add_argument("--private-staging-csv",type=Path)
    a=p.parse_args()
    rows,receipts=run(a.countries)
    if a.private_staging_csv:
        with a.private_staging_csv.open("x",encoding="utf-8",newline="") as f:
            fields=["lei","company","country","entity_status","registration_status","source","source_license","observed_at","last_update","crm_stage"]
            w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(rows)
    print(json.dumps({"schema":"voce.business_graph.pilot.v1","source":"GLEIF","sample_unique_organisations":len(rows),"personal_contacts":0,"crm_live_writes":0,"receipts":receipts},indent=2))
if __name__=="__main__": main()
