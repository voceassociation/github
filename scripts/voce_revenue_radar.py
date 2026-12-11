#!/usr/bin/env python3
"""Bounded read-only procurement source probes for VOCE Radar.
Python standard library; no paid services, no credentials in output.
Run: python3 scripts/voce_revenue_radar.py
SAM_API_KEY is optional; UNGM and ADB remain manual review until approved.
"""
import csv
import datetime as dt
import io
import json
import os
import urllib.request
import urllib.parse
from urllib.error import HTTPError

LIMIT = 12_000_000
TODAY = dt.datetime.now(dt.timezone.utc).date()
def request(url, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, headers={
        "User-Agent": "VOCE-Radar/0.1 (public procurement research)",
        "Accept": "application/json, text/csv, */*",
        **({"Content-Type": "application/json"} if data else {})})
    with urllib.request.urlopen(req, timeout=30) as response:
        body = response.read(LIMIT + 1)
        if len(body) > LIMIT:
            raise ValueError("response_size_limit")
        return body
def get_json(url, payload=None):
    return json.loads(request(url, payload))
def array(obj, key):
    rows = obj.get(key)
    if not isinstance(rows, list):
        raise ValueError("unexpected_response_schema")
    return rows
def text(value):
    if isinstance(value, str):
        return value[:500]
    if isinstance(value, list):
        return " / ".join(filter(None, map(text, value)))[:500]
    if isinstance(value, dict):
        return text(value.get("eng") or value.get("ENG") or next(iter(value.values()), ""))
    return ""
def record(source, identifier, title, url, deadline=None):
    return {"source":source, "id":str(identifier), "title":text(title),
            "source_url":url, "deadline":text(deadline) or None,
            "qualification":"unreviewed"}
def ted():
    start = (TODAY - dt.timedelta(days=7)).strftime("%Y%m%d")
    result = get_json("https://api.ted.europa.eu/v3/notices/search", {
        "query": "publication-date >= " + start,
        "fields": ["publication-number", "notice-title"],
        "page":1,"limit":25,"paginationMode":"PAGE_NUMBER"})
    return [record("TED", n["publication-number"], n.get("notice-title"),
        "https://ted.europa.eu/en/notice/-/detail/" + str(n["publication-number"]))
        for n in array(result,"notices") if n.get("publication-number")]
def world_bank():
    obj = get_json("https://search.worldbank.org/api/procnotices?format=json&rows=25&os=0")
    notices = obj.get("procnotices")
    if not isinstance(notices, dict):
        raise ValueError("unexpected_response_schema")
    rows = []
    for key, n in notices.items():
        if not isinstance(n, dict) or not n.get("submission_date"):
            continue
        if str(n["submission_date"])[:10] < TODAY.isoformat():
            continue
        identifier = n.get("id") or key
        rows.append(record("World Bank", identifier, n.get("notice_title") or n.get("project_name"),
            "https://projects.worldbank.org/en/projects-operations/opportunities",
            n["submission_date"]))
    return rows
def canada():
    url = "https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv"
    reader = csv.DictReader(io.StringIO(request(url).decode("utf-8-sig")))
    required = {"referenceNumber-numeroReference", "title-titre-eng",
                "title-titre-fra", "tenderClosingDate-appelOffresdateCloture",
                "tenderStatus-appelOffresStatut-eng"}
    if not required.issubset(reader.fieldnames or []):
        raise ValueError("unexpected_csv_schema")
    rows = []
    for n in reader:
        identifier = n["referenceNumber-numeroReference"]
        deadline = n["tenderClosingDate-appelOffresdateCloture"]
        if n["tenderStatus-appelOffresStatut-eng"].strip().lower() != "open" or not identifier or not deadline:
            continue
        try:
            close = dt.datetime.fromisoformat(deadline.strip())
            if close.tzinfo is None:
                close = close.replace(tzinfo=dt.timezone(dt.timedelta(hours=-5)))
            if close <= dt.datetime.now(dt.timezone.utc):
                continue
        except ValueError:
            continue
        rows.append(record("CanadaBuys", identifier, n["title-titre-eng"] or n["title-titre-fra"],
            "https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/" + urllib.parse.quote(identifier,safe=""), deadline))
        if len(rows) >= 25:
            break
    return rows
def sam():
    key = os.environ.get("SAM_API_KEY")
    if not key:
        return {"status":"credential_required","records":[]}
    params = urllib.parse.urlencode({"api_key":key,"postedFrom":(TODAY-dt.timedelta(days=7)).strftime("%m/%d/%Y"),
        "postedTo":TODAY.strftime("%m/%d/%Y"),"limit":25})
    obj = get_json("https://api.sam.gov/opportunities/v2/search?" + params)
    return [record("SAM.gov",n["noticeId"],n.get("title"),"https://sam.gov/opp/"+n["noticeId"]+"/view",n.get("responseDeadLine"))
        for n in array(obj,"opportunitiesData") if n.get("noticeId") and n.get("active")=="Yes" and n.get("responseDeadLine")]
def probe(name, fn):
    try:
        data = fn()
        return {"source":name, **(data if isinstance(data,dict) else {"status":"sample_fetched","records":data})}
    except HTTPError as exc:
        return {"source":name,"status":"http_error","http_status":exc.code,"records":[]}
    except Exception as exc:
        # Never emit request URLs or exceptions that could contain API keys.
        return {"source":name,"status":"error","error_type":type(exc).__name__,"records":[]}
def main():
    output = [probe("TED",ted),probe("CanadaBuys",canada),probe("World Bank",world_bank),probe("SAM.gov",sam),
      {"source":"ADB","status":"manual_portal","source_url":"https://www.adb.org/business/opportunities-outreach","records":[]},
      {"source":"UNGM","status":"credential_required_or_manual_portal","source_url":"https://www.ungm.org/Public/Notice","records":[]}]
    print(json.dumps({"schema":"voce.radar.probe.v1","observed_at":dt.datetime.now(dt.timezone.utc).isoformat(),
        "sample_only":True,"sources":output},ensure_ascii=False,indent=2))
if __name__ == "__main__":
    main()
