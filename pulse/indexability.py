"""Read-only technical audit of all declared public VOCE sitemap URLs."""
import concurrent.futures
import datetime as dt
import json
import re
import threading
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urljoin

ORIGIN = "https://voce.life"
SITEMAPS = (ORIGIN + "/sitemap.xml", ORIGIN + "/sitemap-asia.xml")
MAX_URLS = 10000
MAX_BYTES = 4 * 1024 * 1024
MAX_SITEMAPS = 30
USER_AGENT = "VOCE-Pulse/2.0 (public indexability audit)"
LOCK = threading.Lock()
NEXT_REQUEST = 0.0


def public_url(url):
    try:
        p = urlsplit(url)
        return (p.scheme == "https" and p.netloc == "voce.life"
                and p.path.startswith("/") and not p.fragment and not p.query
                and not re.search(r"[\x00-\x20\\]", url))
    except ValueError:
        return False


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def get(url, timeout=15, rate=3):
    """Never follow redirects, never send credentials, cap network rate and size."""
    if not public_url(url):
        raise ValueError("outside configured public origin")
    global NEXT_REQUEST
    with LOCK:
        now = time.monotonic()
        delay = max(0, NEXT_REQUEST - now)
        NEXT_REQUEST = max(now, NEXT_REQUEST) + 1 / rate
    if delay:
        time.sleep(delay)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT,
                                              "Accept-Encoding": "identity"})
    try:
        response = urllib.request.build_opener(NoRedirect()).open(req, timeout=timeout)
    except urllib.error.HTTPError as e:
        response = e
    with response:
        raw = response.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES:
            raise ValueError("response size limit exceeded")
        return response.status, response.headers, raw


def sitemap_items(raw):
    if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper():
        raise ValueError("DTD/entities not accepted")
    tree = ET.fromstring(raw)
    typ = tree.tag.split("}")[-1]
    if typ not in ("urlset", "sitemapindex"):
        raise ValueError("not a sitemap")
    child = "url" if typ == "urlset" else "sitemap"
    out = []
    for item in tree.findall("{*}" + child):
        loc = item.find("{*}loc")
        if loc is None or not loc.text or not public_url(loc.text.strip()):
            raise ValueError("invalid/external sitemap location")
        out.append(loc.text.strip())
    return typ, out


def read_inventory(fetch=get, roots=SITEMAPS):
    pending = list(roots)
    visited, urls, errors = set(), set(), []
    while pending:
        url = pending.pop(0)
        if url in visited:
            continue
        if len(visited) >= MAX_SITEMAPS:
            errors.append({"url": url, "reason": "sitemap limit exceeded"})
            break
        visited.add(url)
        try:
            status, _, raw = fetch(url)
            if status != 200:
                raise ValueError(f"HTTP {status}")
            typ, members = sitemap_items(raw)
            if typ == "sitemapindex":
                pending.extend(members)
            else:
                urls.update(members)
            if len(urls) > MAX_URLS:
                errors.append({"url": url, "reason": "URL budget exceeded; inventory incomplete"})
                break
        except Exception as e:
            errors.append({"url": url, "reason": type(e).__name__ + ": " + str(e)[:200]})
    if not urls:
        errors.append({"reason": "empty inventory"})
    return sorted(urls)[:MAX_URLS], sorted(visited), errors


def robots_groups(text):
    groups, agents, rules = [], [], []
    saw_rules = False
    for line in text.splitlines():
        key, sep, val = line.split("#", 1)[0].partition(":")
        if not sep:
            continue
        key, val = key.strip().lower(), val.strip()
        if key == "user-agent":
            if saw_rules:
                groups.append((agents, rules))
                agents, rules, saw_rules = [], [], False
            agents.append(val.lower())
        elif key in ("allow", "disallow") and agents:
            saw_rules = True
            if val:
                rules.append((key, val))
    if agents:
        groups.append((agents, rules))
    return groups


def googlebot_allowed(text, url):
    groups = robots_groups(text)
    specific = [(a, r) for a, r in groups if "googlebot" in a]
    chosen = specific or [(a, r) for a, r in groups if "*" in a]
    path = urlsplit(url).path
    matches = []
    for _, rules in chosen:
        for key, rule in rules:
            anchored = rule.endswith("$")
            part = rule[:-1] if anchored else rule
            pattern = "^" + re.escape(part).replace(r"\*", ".*") + ("$" if anchored else "")
            if re.search(pattern, path):
                matches.append((len(part.encode("utf-8")), key == "allow"))
    return max(matches)[1] if matches else True


def robots_directives(value):
    return set(re.findall(r"\b(?:noindex|none)\b", value.lower()))


class Head(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_head = True
        self.noindex = []
        self.canonical = []
        self.title = False

    def handle_endtag(self, name):
        if name == "head":
            self.in_head = False

    def handle_starttag(self, name, attrs):
        attr = dict(attrs)
        if name == "body":
            self.in_head = False
        if name == "meta" and (attr.get("name") or "").lower() in ("robots", "googlebot"):
            if robots_directives(attr.get("content") or ""):
                self.noindex.append((attr.get("name") or "").lower())
        if self.in_head and name == "link" and "canonical" in (attr.get("rel") or "").lower().split():
            self.canonical.append(attr.get("href") or "")
        if self.in_head and name == "title":
            self.title = True


def header_noindex(headers):
    for value in headers.get_all("X-Robots-Tag", []):
        target = "all"
        for field in value.split(","):
            field = field.strip()
            key, sep, part = field.partition(":")
            # unavailable_after: is a directive, not a crawler identifier.
            if sep and key.strip().lower() != "unavailable_after":
                target, field = key.strip().lower(), part
            if target in ("all", "googlebot", "robots", "*") and robots_directives(field):
                return True
    return False


def inspect_page(url, robots, fetch=get):
    result = {"url": url, "http_status": None, "issues": [], "warnings": []}
    issues, warnings = result["issues"], result["warnings"]
    if robots is None:
        warnings.append("robots_txt_unverified")
    elif not googlebot_allowed(robots, url):
        issues.append("robots_txt_blocks_googlebot")
    try:
        status, headers, raw = fetch(url)
        result["http_status"] = status
        if 300 <= status < 400:
            issues.append("redirect_in_sitemap")
            target = urljoin(url, headers.get("Location", ""))
            result["redirect"] = target if public_url(target) else "outside-public-origin"
        elif status != 200:
            issues.append("http_" + str(status))
        elif "text/html" not in headers.get("Content-Type", "").lower():
            if header_noindex(headers):
                issues.append("x_robots_tag_noindex")
            warnings.append("non_html_content_unverified")
        else:
            if header_noindex(headers):
                issues.append("x_robots_tag_noindex")
            parser = Head()
            parser.feed(raw.decode("utf-8", errors="replace"))
            if parser.noindex:
                issues.append("html_meta_noindex")
            canonicals = [urljoin(url, c) for c in parser.canonical if c]
            link_headers = headers.get_all("Link", [])
            for value in link_headers:
                for m in re.finditer(r'<([^>]+)>\s*;[^,]*?\brel\s*=\s*["\']?canonical\b', value, re.I):
                    canonicals.append(urljoin(url, m.group(1)))
            canonical_set = sorted(set(canonicals))
            if not canonical_set:
                warnings.append("canonical_missing")
            elif len(canonical_set) > 1:
                issues.append("conflicting_canonicals")
            elif canonical_set[0] != url:
                issues.append("non_self_canonical")
            result["canonical"] = [c if public_url(c) else "outside-public-origin" for c in canonical_set]
            if not parser.title:
                warnings.append("title_missing")
    except Exception as e:
        issues.append("fetch_failed")
        result["error"] = type(e).__name__
    result["technical_status"] = "blocked_or_conflict" if issues else ("unverified" if robots is None or "non_html_content_unverified" in warnings else "eligible")
    # HTTP eligibility is not a Google index verdict.
    result["google_index_status"] = "not_inspected"
    return result


def scan(fetch=get, source_dir=Path(".")):
    inventory_errors = []
    roots = list(SITEMAPS)
    robots = None
    try:
        status, _, raw = fetch(ORIGIN + "/robots.txt")
        if status == 200:
            robots = raw.decode("utf-8", errors="replace")
            for line in robots.splitlines():
                key, sep, value = line.partition(":")
                if sep and key.strip().lower() == "sitemap":
                    value = value.strip()
                    if public_url(value):
                        roots.append(value)
                    else:
                        inventory_errors.append({"reason": "external or invalid robots-declared sitemap"})
        elif status == 404:
            robots = ""
        else:
            raise ValueError(f"HTTP {status}")
    except Exception as e:
        inventory_errors.append({"url": ORIGIN + "/robots.txt", "reason": str(e)[:200]})
    urls, sitemaps, errors = read_inventory(fetch, roots)
    inventory_errors.extend(errors)
    # Compare declared repository pages with live sitemap. This detects a stale
    # deployed sitemap, but does not assume an undeployed candidate is live.
    source = set()
    for filename in ("sitemap.xml", "sitemap-asia.xml"):
        try:
            typ, locations = sitemap_items((source_dir / filename).read_bytes())
            if typ != "urlset":
                raise ValueError("source sitemap index needs explicit expansion")
            source.update(locations)
        except Exception as e:
            inventory_errors.append({"source": filename, "reason": str(e)[:200]})
    inventory = sorted(set(urls) | source)
    if len(inventory) > MAX_URLS:
        inventory_errors.append({"reason": "combined URL budget exceeded; inventory incomplete"})
        inventory = inventory[:MAX_URLS]
    live_set = set(urls)
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        rows = list(pool.map(lambda url: inspect_page(url, robots, fetch), inventory))
    for row in rows:
        row["declared_live"] = row["url"] in live_set
        row["declared_source"] = row["url"] in source
    counts = Counter(row["technical_status"] for row in rows)
    reasons = Counter(issue for row in rows for issue in row["issues"])
    missing = sorted(source - set(urls))
    return {"checked_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "scope": "union of live declared sitemap trees and repository sitemap URLs; not all URLs known to Google",
            "google_index_status": "requires_authorized_url_inspection",
            "sitemaps": sitemaps, "inventory_errors": inventory_errors,
            "inventory_complete": not inventory_errors,
            "live_url_count": len(urls), "source_url_count": len(source),
            "source_only_urls": missing, "live_only_urls": sorted(set(urls) - source),
            "checked_url_count": len(rows), "statuses": dict(counts), "issues": dict(reasons),
            "pages": rows}


if __name__ == "__main__":
    report = scan()
    Path("pulse-indexability.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({k: v for k, v in report.items()
                      if k not in ("pages", "source_only_urls", "live_only_urls")}, indent=2))
    if not report["inventory_complete"] or report["issues"] or report["source_only_urls"]:
        raise SystemExit(1)
