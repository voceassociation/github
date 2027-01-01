from email.message import Message
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import json
import urllib.error

from indexability import ORIGIN, sitemap_items, read_inventory, googlebot_allowed, inspect_page, scan
from google_index import describe, batch, report_state, collect_urls

A = ORIGIN + "/a"
B = ORIGIN + "/b"
C = ORIGIN + "/c"


def page(body="<html><head><title>A</title></head></html>", status=200, **headers):
    h = Message()
    h["Content-Type"] = "text/html"
    for k, v in headers.items():
        h[k.replace("_", "-")] = v
    return status, h, body.encode()


def sitemap(*urls):
    return ("<urlset xmlns='http://www.sitemaps.org/schemas/sitemap/0.9'>" +
            "".join("<url><loc>" + u + "</loc></url>" for u in urls) + "</urlset>").encode()


class Technical(unittest.TestCase):
    def test_sitemap(self):
        self.assertEqual(sitemap_items(sitemap(A, B)), ("urlset", [A, B]))
        with self.assertRaises(ValueError):
            sitemap_items(sitemap("https://other.test/a"))
        with self.assertRaises(ValueError):
            sitemap_items(b"<!DOCTYPE urlset><urlset/>")
        with self.assertRaises(ValueError):
            sitemap_items(sitemap(ORIGIN + "/a?secret=1"))

    def test_nested_deduplicated(self):
        root, child = ORIGIN + "/index.xml", ORIGIN + "/child.xml"
        index = ("<sitemapindex><sitemap><loc>" + child + "</loc></sitemap></sitemapindex>").encode()
        responses = {root: index, child: sitemap(A, A, B)}
        urls, _, errors = read_inventory(lambda u: (200, {}, responses[u]), (root, child))
        self.assertEqual(urls, [A, B])
        self.assertEqual(errors, [])
        self.assertTrue(read_inventory(lambda u: (500, {}, b""), (root,))[2])

    def test_robot_rules(self):
        rules = "User-agent: *\nDisallow: /\nUser-agent: Googlebot\nDisallow: /a*\nAllow: /abc$"
        self.assertFalse(googlebot_allowed(rules, A))
        self.assertTrue(googlebot_allowed(rules, B))
        self.assertTrue(googlebot_allowed(rules, ORIGIN + "/abc"))
        self.assertFalse(googlebot_allowed(rules, ORIGIN + "/abc/"))
        self.assertTrue(googlebot_allowed("User-agent: *\nDisallow: /a\nAllow: /a", A))

    def test_noindex_and_canonical(self):
        def row(body, **h):
            return inspect_page(A, "", lambda _: page(body, **h))
        good = '<head><title>A</title><link rel="canonical" href="/a"></head>'
        self.assertEqual(row(good)["technical_status"], "eligible")
        self.assertEqual(row(good)["google_index_status"], "not_inspected")
        self.assertIn("html_meta_noindex", row('<meta content="none" name="googlebot">')["issues"])
        self.assertIn("html_meta_noindex", row('<meta name="ROBOTS" content="NOINDEX">')["issues"])
        self.assertIn("x_robots_tag_noindex", row(good, X_Robots_Tag="googlebot: nofollow, noindex")["issues"])
        self.assertNotIn("x_robots_tag_noindex", row(good, X_Robots_Tag="bingbot: noindex")["issues"])
        self.assertIn("non_self_canonical", row('<link rel="canonical" href="/b">')["issues"])
        self.assertIn("conflicting_canonicals", row(good, Link='</b>; rel="canonical"')["issues"])
        self.assertIn("redirect_in_sitemap", inspect_page(A, "", lambda _: page(status=302, Location=B))["issues"])
        self.assertIn("http_404", inspect_page(A, "", lambda _: page(status=404))["issues"])
        self.assertIn("robots_txt_blocks_googlebot", inspect_page(A, "User-agent: *\nDisallow: /a", lambda _: page())["issues"])
        self.assertEqual(inspect_page(A, None, lambda _: page())["technical_status"], "unverified")

    def test_scan_all_and_stale_source(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)
            (path / "sitemap.xml").write_bytes(sitemap(A, B, C))
            (path / "sitemap-asia.xml").write_bytes(sitemap(A))
            def fetch(url):
                if url.endswith("sitemap.xml"):
                    return 200, {}, sitemap(A, B)
                if url.endswith("sitemap-asia.xml"):
                    return 200, {}, sitemap(A)
                if url.endswith("robots.txt"):
                    return 200, {}, b"User-agent: *\nAllow: /"
                return page('<head><title>A</title><link rel="canonical" href="' + url + '"></head>')
            result = scan(fetch, path)
            self.assertEqual(result["checked_url_count"], 3)
            self.assertEqual(result["source_only_urls"], [C])
            self.assertTrue(result["inventory_complete"])


class Google(unittest.TestCase):
    def test_verdicts(self):
        for verdict, expected in (("PASS", "indexed"), ("FAIL", "not_indexed"),
                                  ("NEUTRAL", "not_indexed"), ("PARTIAL", "unknown"), (None, "unknown")):
            self.assertEqual(describe({"inspectionResult": {"indexStatusResult": {"verdict": verdict}}}, 100)["status"], expected)

    def test_rotation_and_freshness(self):
        state = {"records": {}, "requests": []}
        calls = []
        fetch = lambda u: (calls.append(u) or {"status": "indexed", "inspected_at": 100})
        persist = lambda s: None
        batch({A, B, C}, state, persist, fetch, 2, now=lambda: 100, pause=lambda _: None)
        batch({A, B, C}, state, persist, fetch, 1, now=lambda: 101, pause=lambda _: None)
        self.assertEqual(calls, [A, B, C])
        self.assertEqual(report_state({A, B, C}, state, 102)["counts"], {"indexed": 3})
        self.assertEqual(report_state({A, B, C}, state, 8*86400)["counts"], {"stale": 3})
        self.assertEqual(report_state({A, B, C}, {"records": {}, "requests": []}, 100)["counts"], {"not_inspected": 3})

    def test_quota_and_error(self):
        state = {"records": {}, "requests": [100]*1000}
        def bad(u):
            raise urllib.error.HTTPError(u, 429, "quota", {}, None)
        self.assertIn("quota", batch({A}, state, lambda s: None, bad, 1, now=lambda: 100, pause=lambda _: None))
        state = {"records": {}, "requests": []}
        self.assertEqual(batch({A, B}, state, lambda s: None, bad, 2, now=lambda: 100, pause=lambda _: None), "Google API HTTP 429")
        self.assertEqual(len(state["requests"]), 1)
        self.assertEqual(state["records"], {})

    def test_extra_urls(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)
            (p / "report.json").write_text(json.dumps({"pages": [{"url": A}]}))
            (p / "extra.csv").write_text(f"URL,Last crawled\n{B},1\nhttps://other.test/x,2\n{C}?token=x,3\n")
            self.assertEqual(collect_urls(p / "report.json", [p / "extra.csv"]), ({A, B}, 2))


if __name__ == "__main__":
    unittest.main()
