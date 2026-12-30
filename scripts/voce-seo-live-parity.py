"""Release-specific SEO parity: fixed public URLs, no credentials or publishing."""
import argparse
import hashlib
import json
import re
import sys
import xml.etree.ElementTree as ET
from email.message import Message
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from pulse.indexability import get, header_noindex, sitemap_items, googlebot_allowed

ORIGIN = "https://voce.life"
PAGES = tuple(f"{prefix}{name}.html" for name in ("global", "health-agent")
              for prefix in ("", "fr/", "it/")) + (
    "research/introspective-technoference.html",
    "research/parental-technoference-language-development.html",
)
FILES = PAGES + ("robots.txt", "llms.txt", "sitemap.xml")
SITEMAP = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
XHTML = "{http://www.w3.org/1999/xhtml}"

def url(path):
    return ORIGIN + "/" + path.removesuffix(".html")

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.head = True
        self.canon = []
        self.alts = []
        self.meta = {}
        self.lang = None
        self.title = []
        self.ld = []
        self.collect = None
        self.buffer = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang")
        if tag == "body":
            self.head = False
        if self.head and tag == "link":
            rel = (a.get("rel") or "").lower().split()
            if "canonical" in rel:
                self.canon.append(a.get("href"))
            if "alternate" in rel and a.get("hreflang"):
                self.alts.append((a["hreflang"], a.get("href")))
        if self.head and tag == "meta":
            k = (a.get("name") or a.get("property") or "").lower()
            if k == "description" or k.startswith(("og:", "twitter:")):
                self.meta.setdefault(k, []).append(a.get("content"))
        if self.head and tag == "title":
            self.collect, self.buffer = "title", []
        if tag == "script" and (a.get("type") or "").lower() == "application/ld+json":
            self.collect, self.buffer = "script", []
    def handle_data(self, data):
        if self.collect:
            self.buffer.append(data)
    def handle_endtag(self, tag):
        if tag == "head":
            self.head = False
        if tag == self.collect:
            data = "".join(self.buffer)
            if tag == "title":
                self.title.append(data.strip())
            else:
                self.ld.append(json.dumps(json.loads(data), sort_keys=True, ensure_ascii=False))
            self.collect, self.buffer = None, []

def html_signature(raw):
    p = Head()
    p.feed(raw.decode("utf-8", errors="strict"))
    p.close()
    return p

def xml_signature(raw):
    sitemap_items(raw)  # rejects external locations, invalid XML and DTD/entities
    tree = ET.fromstring(raw)
    assert tree.tag == SITEMAP + "urlset"
    rows = {}
    for node in tree.findall(SITEMAP + "url"):
        loc = node.findtext(SITEMAP + "loc")
        if loc in rows:
            raise ValueError("duplicate sitemap loc")
        rows[loc] = sorted((x.get("hreflang"), x.get("href"))
                           for x in node.findall(XHTML + "link")
                           if x.get("rel") == "alternate")
    return rows

def verify(path, source, status, headers, live):
    issues = []
    if status != 200:
        return ["http_" + str(status)]
    if header_noindex(headers):
        issues.append("x_robots_tag_noindex")
    content_type = headers.get("Content-Type", "").lower()
    try:
        if path in PAGES:
            if "text/html" not in content_type:
                issues.append("content_type")
            expected, observed = html_signature(source), html_signature(live)
            if expected.canon != [url(path)] or observed.canon != expected.canon:
                issues.append("canonical")
            if not expected.title or observed.title != expected.title:
                issues.append("title")
            if not expected.meta.get("description"):
                issues.append("source_description_missing")
            if observed.lang != expected.lang:
                issues.append("language")
            if sorted(observed.alts) != sorted(expected.alts):
                issues.append("hreflang")
            for key, values in expected.meta.items():
                if observed.meta.get(key) != values:
                    issues.append("metadata:" + key)
            if not expected.ld or not set(expected.ld).issubset(observed.ld):
                issues.append("json_ld")
            # Existing HTML parser verifies noindex directives.
            from pulse.indexability import Head as IndexHead
            index = IndexHead()
            index.feed(live.decode("utf-8", errors="strict"))
            if index.noindex:
                issues.append("meta_noindex")
        elif path == "sitemap.xml":
            if "xml" not in content_type:
                issues.append("content_type")
            if xml_signature(source) != xml_signature(live):
                issues.append("sitemap_locations_or_hreflang")
            if source != live:
                issues.append("content_bytes")
        else:
            source.decode("utf-8", errors="strict")
            live.decode("utf-8", errors="strict")
            if not re.search(r"charset\s*=\s*['\"]?utf-8\b", content_type) or "text/plain" not in content_type:
                issues.append("content_type_utf8")
            if source != live:
                issues.append("content_bytes")
            if path == "robots.txt" and not all(
                    googlebot_allowed(live.decode("utf-8"), url(page)) for page in PAGES):
                issues.append("googlebot_blocked")
    except (ValueError, TypeError, AssertionError, ET.ParseError) as e:
        issues.append("invalid_representation:" + type(e).__name__)
    return issues

def check_sources(src):
    signatures = {p: html_signature(src[p]) for p in PAGES}
    sitemap = xml_signature(src["sitemap.xml"])
    for name in ("global", "health-agent"):
        group = {url(f"{prefix}{name}.html") for prefix in ("", "fr/", "it/")}
        for p in PAGES:
            if url(p) not in group:
                continue
            als = signatures[p].alts
            assert {lang for lang, _ in als} == {"en", "fr", "it", "x-default"}
            assert len(als) == 4 and {href for _, href in als} == group
            assert sorted(als) == sitemap[url(p)]
    assert "MistralAI-User" in src["robots.txt"].decode("utf-8")
    assert "技术资料索引" in src["llms.txt"].decode("utf-8")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true")
    args = parser.parse_args()
    src = {p: (ROOT / p).read_bytes() for p in FILES}
    check_sources(src)
    rows = []
    for path, raw in src.items():
        if args.live:
            try:
                status, headers, data = get(url(path))
                issues = verify(path, raw, status, headers, data)
            except Exception as e:
                status, data, issues = None, b"", ["fetch:" + type(e).__name__]
        else:
            headers = Message()
            headers["Content-Type"] = ("text/html" if path in PAGES else
                                       "application/xml" if path.endswith(".xml") else
                                       "text/plain") + "; charset=utf-8"
            status, data = 200, raw
            issues = verify(path, raw, status, headers, data)
            assert not verify(path, raw, status, headers, raw)
            # Negative fixtures confirm each format fails closed.
            assert verify(path, raw, 404, headers, raw)
            assert verify(path, raw, status, headers, b"")
            if path in PAGES:
                without_ld = re.sub(br'<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>.*?</script>', b"", raw, flags=re.I | re.S)
                assert "json_ld" in verify(path, raw, status, headers, without_ld)
            elif path == "sitemap.xml":
                without_alternates = re.sub(br'<xhtml:link\b[^>]*/>', b"", raw, flags=re.I)
                assert "sitemap_locations_or_hreflang" in verify(path, raw, status, headers, without_alternates)
            else:
                broken = Message()
                broken["Content-Type"] = "text/plain; charset=windows-1252"
                assert "content_type_utf8" in verify(path, raw, status, broken, raw)
        rows.append({"path": path, "http_status": status, "source_sha256": digest(raw),
                     "observed_sha256": digest(data), "exact_bytes": raw == data,
                     "issues": issues})
    passed = sum(not r["issues"] for r in rows)
    report = {"mode": "live" if args.live else "offline", "passed": passed,
              "total": len(rows), "files": rows}
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if args.live:
        (ROOT / "seo-live-parity.json").write_text(json.dumps(report, indent=2) + "\n")
    return 0 if passed == len(rows) else 1

if __name__ == "__main__":
    raise SystemExit(main())
