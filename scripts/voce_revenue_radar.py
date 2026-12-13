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
    params = urllib.parse.urlencode({
        "format":"json","rows":25,"os":0,"fl":"id,submission_deadline_date,project_ctry_name,project_id,project_name,notice_title,notice_type",
        "srt":"submission_deadline_date","order":"desc","apilang":"en","srce":"both",
        "notice_type_exact":"Invitation for Bids^Invitation for Prequalification^Request for Expression of Interest",
        "deadline_strdate":TODAY.isoformat()})
    obj = get_json("https://search.worldbank.org/api/v2/procnotices?" + params)
    notices = obj.get("procnotices", obj.get("notices"))
    if isinstance(notices, dict):
        notices = list(notices.values())
    if not isinstance(notices, list):
        return {"status":"schema_unmapped","top_level_keys":list(obj)[:20],"records":[]}
    rows = []
    for n in notices:
        if not isinstance(n, dict):
            continue
        identifier = n.get("id")
        deadline = n.get("submission_deadline_date")
        if not identifier or not deadline:
            continue
        try:
            close = dt.date.fromisoformat(str(deadline)[:10])
        except ValueError:
            continue
        if close < TODAY:
            continue
        rows.append(record("World Bank", identifier, n.get("notice_title") or n.get("project_name"),
            "https://projects.worldbank.org/en/projects-operations/procurement-detail/" + urllib.parse.quote(str(identifier),safe=""),deadline))
    return {"status":"sample_fetched" if rows else "no_verified_sample",
            "records":rows,"returned_count":len(notices),
            "field_names":list(next((n for n in notices if isinstance(n,dict)),{}))[:30]}
def canada():
    url = "https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv"
    # Prefer official CSV; allow an authorised local download as fallback.
    local = os.environ.get("VOCE_CANADA_CSV")
    if local:
        with open(local, "rb") as handle:
            raw = handle.read(40_000_001)
    else:
        req = urllib.request.Request(url, headers={"User-Agent":"VOCE-Radar/0.1","Accept":"text/csv"})
        with urllib.request.urlopen(req, timeout=30) as response:
            raw = response.read(40_000_001)
    if len(raw) > 40_000_000:
        return {"status":"response_size_limit","records":[]}
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    required = {"referenceNumber-numeroReference", "title-titre-eng",
                "title-titre-fra", "tenderClosingDate-appelOffresdateCloture",
                "tenderStatus-appelOffresStatut-eng"}
    if not required.issubset(reader.fieldnames or []):
        return {"status":"schema_unmapped","missing_columns":sorted(required-set(reader.fieldnames or [])),"records":[]}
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
    return {"status":"sample_fetched" if rows else "no_verified_sample","records":rows}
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
        return {"source":name,"status":"access_denied" if exc.code==403 else "http_error","http_status":exc.code,"records":[]}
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
