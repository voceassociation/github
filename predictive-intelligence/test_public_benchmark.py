"""Verify public benchmark snapshot against referenced aggregate reports; no network."""
import csv
import json
import math
from pathlib import Path
from html.parser import HTMLParser
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
ORIGIN = "https://voceassociation-voce-predictive-intelligence.static.hf.space/"
METHODS = {"last-value", "time-moe-50m", "timer-base-84m", "median-3", "median-8", "ema-8", "adaptive"}
LOCALES = {"index.html": "en", "fr.html": "fr", "it.html": "it", "zh.html": "zh-Hans", "ar.html": "ar", "es.html": "es"}

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.html = {}
        self.canonicals = []
        self.alternates = {}
        self.methods = set()
        self.links = set()
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.html = a
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a["href"])
        if tag == "link" and a.get("rel") == "alternate":
            self.alternates[a["hreflang"]] = a["href"]
        if tag == "tr" and a.get("data-method"):
            self.methods.add(a["data-method"])
        if tag == "a":
            self.links.add(a.get("href"))

class PublicBenchmarkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.evidence = json.loads((PUBLIC / "evidence.json").read_text())
        with (PUBLIC / "benchmark.csv").open(newline="") as f:
            cls.rows = list(csv.DictReader(f))

    def test_snapshot_and_aggregate(self):
        self.assertEqual(self.evidence["schema"], "voce.predictive-pulse-benchmark.v1")
        self.assertEqual(len(self.rows), 42)
        index = {(r["run_id"], r["service"], r["method"]): r for r in self.rows}
        self.assertEqual(len(index), 42)
        observations = calls = heldout = wins_persistence = wins_simple = 0
        for run in self.evidence["runs"]:
            report = run["report"]
            self.assertEqual(report["interval_seconds"], 2)
            self.assertEqual(set(report["results"]), {"voce-web", "voce-public-mcp"})
            for service, x in report["results"].items():
                self.assertEqual(x["status"], "EXECUTED")
                self.assertEqual(x["usable_contiguous_points"], 128)
                self.assertEqual(x["observations"], 24)
                self.assertFalse(x["quarantined"])
                observations += x["usable_contiguous_points"]
                heldout += x["observations"]
                wins_persistence += x["policy"]["mae"] < x["baseline"]["mae"]
                wins_simple += x["policy"]["mae"] < x["best_simple_mae"]
                scores = {"last-value": x["baseline"], "adaptive": x["policy"], **x["model_scores"]}
                self.assertEqual(set(scores), METHODS)
                for method, score in scores.items():
                    row = index[(run["id"], service, method)]
                    self.assertEqual(row["dataset_sha256"], report["dataset_sha256"])
                    self.assertEqual(row["source_url"], run["source"])
                    self.assertEqual(row["commit"], run["commit"])
                    self.assertEqual(int(row["heldout_origins"]), x["observations"])
                    self.assertEqual(int(row["usable_points"]), x["usable_contiguous_points"])
                    for metric in ("mae", "rmse"):
                        number = float(row[metric + "_ms"])
                        self.assertTrue(math.isfinite(number) and number >= 0)
                        self.assertEqual(number, score[metric])
                    if "inference_calls" in score:
                        self.assertEqual(int(row["inference_calls"]), score["inference_calls"])
                        calls += score["inference_calls"]
                    else:
                        self.assertEqual(row["inference_calls"], "")
        t = self.evidence["totals"]
        self.assertEqual((observations, calls, heldout, wins_persistence, wins_simple), (768, 384, 144, 6, 4))
        self.assertEqual((t["observations"], t["model_inferences"], t["heldout_origins"], t["adaptive_beats_persistence"], t["adaptive_beats_best_simple"]), (observations, calls, heldout, wins_persistence, wins_simple))

    def test_multilingual_discovery(self):
        expected = {language: ORIGIN + filename for filename, language in LOCALES.items()}
        expected["x-default"] = ORIGIN + "index.html"
        for filename, language in LOCALES.items():
            with self.subTest(language=language):
                p = Page()
                p.feed((PUBLIC / filename).read_text())
                self.assertEqual(p.html.get("lang"), language)
                self.assertEqual(p.canonicals, [ORIGIN + filename])
                self.assertEqual(p.alternates, expected)
                self.assertEqual(p.methods, METHODS)
                self.assertTrue(set(LOCALES) <= p.links)
                self.assertTrue({"benchmark.csv", "evidence.json"} <= p.links)
                if language == "ar":
                    self.assertEqual(p.html.get("dir"), "rtl")

    def test_discovery_manifest(self):
        ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9",
              "h": "http://www.w3.org/1999/xhtml"}
        root = ET.parse(PUBLIC / "sitemap.xml").getroot()
        rows = root.findall("s:url", ns)
        expected = {lang: ORIGIN + fn for fn, lang in LOCALES.items()}
        expected["x-default"] = ORIGIN + "index.html"
        self.assertEqual({row.findtext("s:loc", namespaces=ns) for row in rows}, {ORIGIN + fn for fn in LOCALES})
        for row in rows:
            self.assertEqual({x.attrib["hreflang"]: x.attrib["href"] for x in row.findall("h:link", ns)}, expected)
            self.assertEqual(row.findtext("s:lastmod", namespaces=ns), "2026-12-30")
        self.assertIn(ORIGIN + "sitemap.xml", (PUBLIC / "robots.txt").read_text())
        self.assertIn("US edge codes only", (PUBLIC / "llms.txt").read_text())

    def test_versioned_publication_ledger(self):
        ledger = json.loads((ROOT / "public-distribution.json").read_text())
        self.assertEqual(ledger["schema"], "voce.predictive-distribution.v1")
        self.assertEqual(ledger["canonical_identity"], "voceassociation")
        self.assertEqual({x["channel"] for x in ledger["confirmed"]}, {"GitHub","Hugging Face Spaces","Hugging Face Datasets"})
        self.assertTrue(any("Asia" in x["channel"] for x in ledger["not_verified"]))

if __name__ == "__main__":
    unittest.main()
