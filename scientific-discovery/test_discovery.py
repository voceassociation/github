import copy
import json
import tempfile
import unittest
from pathlib import Path

from discovery import atlas_query, evaluate, load, query


HERE = Path(__file__).resolve().parent


class DiscoveryTests(unittest.TestCase):
    def setUp(self):
        self.graph, self.digest = load(HERE / "fixture.json")

    def test_provenance_query_excludes_holdout(self):
        links = query(self.graph, "m3")
        self.assertEqual([x["edge"]["id"] for x in links], ["e4"])
        self.assertEqual(links[0]["source"]["license"], "CC0-1.0")

    def test_held_out_prediction_beats_popularity_on_toy_fixture(self):
        result = evaluate(self.graph, self.digest)
        self.assertEqual((result["hypotheses"][0]["molecule"], result["hypotheses"][0]["biomarker"]), ("m3", "b2"))
        self.assertEqual(result["hypotheses"][0]["supporting_edge_paths"], [["e4", "e6"]])
        self.assertEqual(result["path_model_precision"], 1.0)
        self.assertEqual(result["popularity_baseline_precision"], 0.0)
        self.assertEqual(result, evaluate(self.graph, self.digest))

    def test_missing_provenance_rejected(self):
        modified = copy.deepcopy(self.graph)
        modified["edges"][0]["source_id"] = "missing"
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "bad.json"
            path.write_text(json.dumps(modified))
            with self.assertRaisesRegex(ValueError, "provenance"):
                load(path)

    def test_synthetic_doi_rejected_and_public_doi_syntax_accepted(self):
        modified = copy.deepcopy(self.graph)
        modified["sources"][0]["doi"] = "10.1000/example"
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "graph.json"
            path.write_text(json.dumps(modified))
            with self.assertRaisesRegex(ValueError, "synthetic sources"):
                load(path)
            modified["scope"] = "public_research"
            path.write_text(json.dumps(modified))
            self.assertEqual(load(path)[0]["scope"], "public_research")

    def test_atlas_adapter_preserves_boundaries(self):
        atlas = {"schema": 3, "nodes": [{"id": "a"}, {"id": "b"}],
                 "edges": [{"id": "a--b", "source": "a", "target": "b",
                            "semantic_type": "correlation", "inference_boundary": "causality_prohibited",
                            "evidence": [{"title": "Example", "url": "/example"}]}]}
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "atlas.json"
            path.write_text(json.dumps(atlas))
            result = atlas_query(path, "a")
            self.assertEqual(result["documented_relations"][0]["inference_boundary"], "causality_prohibited")
            atlas["edges"][0]["evidence"] = []
            path.write_text(json.dumps(atlas))
            with self.assertRaisesRegex(ValueError, "missing evidence"):
                atlas_query(path, "a")


if __name__ == "__main__":
    unittest.main()
