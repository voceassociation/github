"""Private, quota-bounded URL Inspection of declared public VOCE URLs.

Run from an authorized private operator environment, never a public Actions job.
No Google response, OAuth token or unlisted Search Console URL is printed.
"""
import argparse
import csv
import datetime as dt
import fcntl
import json
import os
from pathlib import Path
import tempfile
import time
import urllib.error
import urllib.request

from indexability import NoRedirect, public_url

API = "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect"
PROPERTY = "sc-domain:voce.life"
DAILY_CAP = 1000
FRESH_SECONDS = 7 * 86400


def save_private(path, obj):
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=".pulse-")
    try:
        with os.fdopen(fd, "w") as f:
            json.dump(obj, f, indent=2)
            f.write("\n")
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def describe(raw, timestamp):
    x = raw.get("inspectionResult", {}).get("indexStatusResult", {})
    v = x.get("verdict")
    status = {"PASS": "indexed", "FAIL": "not_indexed", "NEUTRAL": "not_indexed"}.get(v, "unknown")
    return {"status": status, "inspected_at": timestamp, "verdict": v,
            **{key: x.get(key) for key in ("coverageState", "indexingState", "robotsTxtState",
                                           "pageFetchState", "lastCrawlTime", "googleCanonical",
                                           "userCanonical")}}


def inspect(url, token, property_url):
    if not public_url(url):
        raise ValueError("URL outside public allowlist")
    data = json.dumps({"inspectionUrl": url, "siteUrl": property_url,
                       "languageCode": "en-US"}).encode()
    request = urllib.request.Request(API, data=data, headers={
        "Authorization": "Bearer " + token, "Content-Type": "application/json",
        "Accept": "application/json"})
    with urllib.request.build_opener(NoRedirect()).open(request, timeout=20) as response:
        data = response.read(512 * 1024 + 1)
        if len(data) > 512 * 1024:
            raise ValueError("response too large")
        return describe(json.loads(data), time.time())


def collect_urls(technical_report, extras):
    report = json.loads(technical_report.read_text())
    urls = {row["url"] for row in report.get("pages", []) if public_url(row.get("url", ""))}
    rejected = 0
    for entry in extras:
        with entry.open(encoding="utf-8-sig", newline="") as f:
            for row in csv.reader(f):
                if not row:
                    continue
                candidate = row[0].strip()
                if public_url(candidate):
                    urls.add(candidate)
                elif candidate.lower().startswith(("http:", "https:")):
                    rejected += 1
    return urls, rejected


def report_state(urls, state, now, rejected=0, blocker=None):
    records = state["records"]
    rows, counts = [], {}
    for url in sorted(urls):
        row = dict(records.get(url, {}))
        age = now - row.get("inspected_at", 0)
        status = row.get("status", "not_inspected")
        if row and (age > FRESH_SECONDS or age < 0):
            status = "stale"
        counts[status] = counts.get(status, 0) + 1
        rows.append({"url": url, **row, "current_status": status})
    return {
        "checked_at": dt.datetime.fromtimestamp(now, dt.timezone.utc).isoformat(),
        "scope": "public sitemap URLs plus operator-supplied Search Console examples; Google-known URLs absent from both are not enumerable",
        "inspection_status": "blocked" if blocker else ("complete_fresh" if not any(counts.get(k, 0) for k in ("unknown", "stale", "not_inspected")) else "partial"),
        "blocker": blocker, "rejected_noncanonical_or_external_extra_urls": rejected,
        "url_count": len(rows), "counts": counts, "pages": rows,
        "nonindexed": [row for row in rows if row["current_status"] == "not_indexed"],
        "unverified": [row for row in rows if row["current_status"] not in ("indexed", "not_indexed")]
    }


def batch(urls, state, persist, fetch, limit, now=time.time, pause=time.sleep):
    timestamp = now()
    used = [x for x in state["requests"] if timestamp - 86400 <= x <= timestamp]
    state["requests"] = used
    available = max(0, min(limit, DAILY_CAP - len(used)))
    # Inspect never checked URLs before refreshing the oldest observations.
    records = state["records"]
    order = sorted(urls, key=lambda u: (u in records, records.get(u, {}).get("inspected_at", 0), u))
    blocker = None
    for url in order[:available]:
        # Reserve quota before calling; retries/restarts cannot erase requests.
        state["requests"].append(now())
        persist(state)
        try:
            records[url] = fetch(url)
        except urllib.error.HTTPError as e:
            blocker = "Google API HTTP " + str(e.code)
            # Abort rather than retry across auth, quota, or transient errors.
            break
        except Exception as e:
            blocker = "Google API " + type(e).__name__
            break
        persist(state)
        pause(1)
    if not available and urls:
        blocker = "local rolling 24h quota exhausted"
    return blocker


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--technical-report", type=Path, required=True)
    ap.add_argument("--extra-urls", type=Path, action="append", default=[])
    ap.add_argument("--private-dir", type=Path, required=True)
    ap.add_argument("--property", choices=[PROPERTY, "https://voce.life/"], default=PROPERTY)
    ap.add_argument("--limit", type=int, default=DAILY_CAP)
    args = ap.parse_args()
    if not 0 <= args.limit <= DAILY_CAP:
        ap.error("limit must be between 0 and 1000")
    if os.environ.get("GITHUB_ACTIONS") == "true":
        ap.error("Google data is private: run from authorized private operator environment")
    private_dir = args.private_dir.resolve()
    if private_dir.is_relative_to(Path.cwd().resolve()):
        ap.error("private-dir must be outside the repository checkout")
    private_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
    os.chmod(private_dir, 0o700)
    state_file = private_dir / "google-inspection-state.json"
    lock_file = private_dir / "google-inspection.lock"
    urls, rejected = collect_urls(args.technical_report, args.extra_urls)
    token = os.environ.get("GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN")
    with lock_file.open("a") as lock:
        os.chmod(lock_file, 0o600)
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        state = json.loads(state_file.read_text()) if state_file.exists() else {"requests": [], "records": {}}
        blocker = "authorized OAuth token unavailable" if not token else None
        if token:
            blocker = batch(urls, state, lambda s: save_private(state_file, s),
                            lambda url: inspect(url, token, args.property), args.limit)
        report = report_state(urls, state, time.time(), rejected, blocker)
        save_private(private_dir / "google-index-report.json", report)
        # Only an explicit private operator receives the aggregate counts.
        print(json.dumps({k: v for k, v in report.items() if k not in ("pages", "nonindexed", "unverified")}, indent=2))
        if blocker or report["inspection_status"] != "complete_fresh":
            raise SystemExit(1)


if __name__ == "__main__":
    main()
