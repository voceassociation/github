#!/usr/bin/env python3
"""Read-only, rate-limited production sitemap audit; never changes indexing policy."""
import concurrent.futures as cf
import json, re, time, sys, urllib.request, urllib.error, urllib.parse
from html.parser import HTMLParser
from xml.etree import ElementTree as ET
from pathlib import Path

BASE = "https://voce.life"
UA = "VOCE-ARGOS-Indexability-Audit/1.0"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None
opener = urllib.request.build_opener(NoRedirect())
def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xml;q=0.9,*/*;q=0.1"})
    try:
        response = opener.open(req, timeout=20)
    except urllib.error.HTTPError as e:
        response = e
    with response as r:
        return r.status, r.headers, r.read(8*1024*1024+1)

class Meta(HTMLParser):
    def __init__(self):
        super().__init__()
        self.robots, self.canonical = [], []
    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k,v in attrs}
        if tag == "meta" and a.get("name","").lower() in ("robots","googlebot"):
            self.robots.append(a.get("content",""))
        if tag == "link" and "canonical" in a.get("rel","").lower().split():
            self.canonical.append(a.get("href",""))

def sitemap(name):
    status, headers, body = fetch(BASE+"/"+name)
    if status != 200 or len(body)>8*1024*1024:
        raise RuntimeError(f"{name}: HTTP {status} or size limit")
    root = ET.fromstring(body)
    if root.tag.split("}")[-1] != "urlset":
        raise RuntimeError(f"{name}: expected urlset")
    return [n.text.strip() for n in root.findall("{*}url/{*}loc") if n.text]

def blocked(values):
    return any(re.search(r"(?<![\w-])(?:noindex|none)(?![\w-])", v, re.I) for v in values)
def inspect(url):
    row={"url":url,"issues":[]}
    p=urllib.parse.urlsplit(url)
    if p.scheme!="https" or p.netloc!="voce.life" or p.username or p.password or p.fragment:
        row["issues"].append("out_of_scope_url")
        return row
    if re.search(r"/(?:api|vault|admin|preview|login)(?:/|$)",p.path,re.I):
        row["issues"].append("potentially_nonpublic_sitemap_url")
        return row
    try:
        status,h,b=fetch(url)
        row.update(status=status,location=h.get("Location"),x_robots_tag=h.get_all("X-Robots-Tag") or [])
        if status!=200: row["issues"].append("http_"+str(status))
        if blocked(row["x_robots_tag"]): row["issues"].append("header_noindex")
        if len(b)>8*1024*1024: row["issues"].append("body_truncated")
        elif "text/html" in h.get("Content-Type","").lower():
            parser=Meta(); parser.feed(b.decode("utf-8",errors="replace"))
            row.update(robots=parser.robots,canonical=parser.canonical)
            if blocked(parser.robots): row["issues"].append("html_noindex")
            if len(parser.canonical)!=1 or urllib.parse.urljoin(url,parser.canonical[0])!=url:
                row["issues"].append("canonical_review")
        elif status==200: row["issues"].append("non_html_review")
    except Exception as e:
        row["issues"].append("transport_error")
        row["error"]=str(e)
    return row

def main():
    sources={n:sitemap(n) for n in ("sitemap.xml","sitemap-asia.xml")}
    urls=sorted(set(u for values in sources.values() for u in values))
    results=[]
    # Four requests maximum per second, four concurrent workers.
    with cf.ThreadPoolExecutor(max_workers=4) as pool:
        for i in range(0,len(urls),4):
            start=time.monotonic()
            results.extend(pool.map(inspect,urls[i:i+4]))
            time.sleep(max(0,1-(time.monotonic()-start)))
            if i%100==0: print(f"Checked {len(results)}/{len(urls)}",flush=True)
    issues=[r for r in results if r["issues"]]
    report={"source_counts":{k:len(v) for k,v in sources.items()},"unique_urls":len(urls),"checked":len(results),"issues":issues,"results":results}
    Path("argos-indexability-report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n")
    print(json.dumps({"unique_urls":len(urls),"checked":len(results),"issue_count":len(issues),"noindex":[r for r in issues if any("noindex" in i for i in r["issues"])]},ensure_ascii=False))
    return 1 if issues else 0
if __name__=="__main__":
    sys.exit(main())
