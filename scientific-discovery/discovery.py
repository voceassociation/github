#!/usr/bin/env python3
"""Offline, provenance-linked research graph and falsifiable link-prediction demo.

Only explicit assertions are facts. Predicted links are computational hypotheses.
No patient data, clinical interpretation, external API calls, or model dependency.
"""

import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

VERSION = "1.0.0"
DOI = re.compile(r"^10\.\d{4,9}/\S+$", re.I)
TYPES = {"molecule", "pathway", "biomarker"}
RELATIONS = {
    "participates_in": ("molecule", "pathway"),
    "associated_with": ("pathway", "biomarker"),
    "observed_link": ("molecule", "biomarker"),
}


def load(path):
    raw = Path(path).read_bytes()
    graph = json.loads(raw)
    if graph.get("schema_version") != 1 or graph.get("scope") not in {"synthetic", "public_research"}:
        raise ValueError("unsupported schema_version or scope")
    nodes = graph.get("nodes")
    sources = graph.get("sources")
    edges = graph.get("edges")
    if not all(isinstance(x, list) for x in (nodes, sources, edges)):
        raise ValueError("nodes, sources and edges must be arrays")
    node_map = {n["id"]: n for n in nodes}
    source_map = {s["id"]: s for s in sources}
    if len(node_map) != len(nodes) or len(source_map) != len(sources):
        raise ValueError("duplicate node or source ID")
    for node in nodes:
        if node.get("type") not in TYPES or not node.get("label"):
            raise ValueError("unknown node type or missing label")
    for source in sources:
        if not source.get("title") or not source.get("license") or not source.get("origin"):
            raise ValueError("source needs title, license and origin")
        if source.get("doi") and not DOI.fullmatch(source["doi"]):
            raise ValueError("invalid DOI syntax")
        if graph["scope"] == "synthetic" and source.get("doi"):
            raise ValueError("synthetic sources cannot claim a DOI")
        if graph["scope"] == "public_research" and not source.get("doi"):
            raise ValueError("public research source needs a DOI")
    edge_ids = set()
    for edge in edges:
        eid = edge["id"]
        if eid in edge_ids:
            raise ValueError("duplicate edge ID")
        edge_ids.add(eid)
        src, dst = node_map.get(edge.get("from")), node_map.get(edge.get("to"))
        if not src or not dst or RELATIONS.get(edge.get("relation")) != (src["type"], dst["type"]):
            raise ValueError("edge endpoints or relation invalid")
        if edge.get("source_id") not in source_map or not edge.get("evidence_note"):
            raise ValueError("edge needs provenance and evidence_note")
        if edge.get("status") not in {"training", "holdout"}:
            raise ValueError("edge needs training or holdout status")
        if edge["status"] == "holdout" and edge["relation"] != "observed_link":
            raise ValueError("only observed links may be held out")
    return graph, hashlib.sha256(raw).hexdigest()


def query(graph, node_id, include_holdout=False):
    if node_id not in {n["id"] for n in graph["nodes"]}:
        raise ValueError("unknown node")
    sources = {s["id"]: s for s in graph["sources"]}
    return [{"edge": e, "source": sources[e["source_id"]]}
            for e in graph["edges"]
            if (e["from"] == node_id or e["to"] == node_id)
            and (include_holdout or e["status"] == "training")]


def atlas_query(path, node_id):
    """Reuse the published Atlas schema 3 without rewriting its curated graph."""
    atlas = json.loads(Path(path).read_text(encoding="utf-8"))
    if atlas.get("schema") != 3 or not isinstance(atlas.get("edges"), list):
        raise ValueError("expected VOCE Atlas schema 3")
    if node_id not in {n["id"] for n in atlas["nodes"]}:
        raise ValueError("unknown Atlas node")
    results = []
    for edge in atlas["edges"]:
        if node_id not in (edge.get("source"), edge.get("target")):
            continue
        if not edge.get("evidence") or not edge.get("semantic_type") or not edge.get("inference_boundary"):
            raise ValueError("Atlas relation missing evidence or inference boundary")
        results.append({"relation_id": edge["id"], "source": edge["source"],
                        "target": edge["target"], "semantic_type": edge["semantic_type"],
                        "inference_boundary": edge["inference_boundary"],
                        "evidence": edge["evidence"]})
    return {"node": node_id, "documented_relations": results,
            "warning": "Graph traversal does not assert causality or clinical validity."}


def evaluate(graph, digest, top_k=1):
    """Rank missing molecule-biomarker links by shared pathway; compare popularity."""
    if top_k < 1:
        raise ValueError("top_k must be positive")
    nodes = graph["nodes"]
    edges = graph["edges"]
    molecules = sorted(n["id"] for n in nodes if n["type"] == "molecule")
    biomarkers = sorted(n["id"] for n in nodes if n["type"] == "biomarker")
    train = [e for e in edges if e["status"] == "training"]
    holdout = {(e["from"], e["to"]) for e in edges if e["status"] == "holdout"}
    observed = {(e["from"], e["to"]) for e in train if e["relation"] == "observed_link"}
    mp = {(e["from"], e["to"]): e for e in train if e["relation"] == "participates_in"}
    pb = {(e["from"], e["to"]): e for e in train if e["relation"] == "associated_with"}
    popularity = Counter(e["to"] for e in train if e["relation"] == "observed_link")
    candidates = []
    for molecule in molecules:
        for biomarker in biomarkers:
            if (molecule, biomarker) in observed:
                continue
            paths = [[a["id"], b["id"]] for (m, pathway), a in mp.items()
                     if m == molecule for (p, marker), b in pb.items()
                     if p == pathway and marker == biomarker]
            candidates.append({"molecule": molecule, "biomarker": biomarker,
                               "score": len(paths), "supporting_edge_paths": sorted(paths)})
    ranked = sorted(candidates, key=lambda c: (-c["score"], c["molecule"], c["biomarker"]))
    baseline = sorted(candidates, key=lambda c: (-popularity[c["biomarker"]], c["molecule"], c["biomarker"]))
    def precision(items):
        return sum((c["molecule"], c["biomarker"]) in holdout for c in items[:top_k]) / min(top_k, len(items)) if items else 0.0
    return {
        "kind": "computational_link_hypotheses", "schema_version": 1,
        "engine": "voce-offline-path-ranker", "engine_version": VERSION,
        "input_sha256": digest, "scope": graph["scope"], "seed": None,
        "protocol": "fixed explicit training/holdout split; no holdout edges in scoring; lexical tie-break",
        "metric": "precision_at_k", "k": top_k, "holdout_count": len(holdout),
        "candidate_count": len(candidates), "path_model_precision": precision(ranked),
        "popularity_baseline_precision": precision(baseline),
        "hypotheses": ranked,
        "limitation": "Graph proximity is not biological causation or a clinical finding; synthetic fixture metrics do not generalise.",
    }


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("command", choices=["validate", "query", "evaluate", "atlas-query"])
    p.add_argument("graph", type=Path)
    p.add_argument("--node", help="node ID for query")
    p.add_argument("--top-k", type=int, default=1)
    args = p.parse_args()
    try:
        if args.command == "atlas-query":
            if not args.node:
                p.error("atlas-query requires --node")
            out = atlas_query(args.graph, args.node)
        else:
            graph, digest = load(args.graph)
        if args.command == "atlas-query":
            pass
        elif args.command == "validate":
            out = {"valid": True, "input_sha256": digest, "nodes": len(graph["nodes"]),
                   "edges": len(graph["edges"]), "sources": len(graph["sources"])}
        elif args.command == "query":
            if not args.node:
                p.error("query requires --node")
            out = {"node": args.node, "assertions": query(graph, args.node)}
        else:
            out = evaluate(graph, digest, args.top_k)
    except (ValueError, KeyError, TypeError, json.JSONDecodeError) as exc:
        p.error(str(exc))
    print(json.dumps(out, indent=2, ensure_ascii=False, sort_keys=True))


if __name__ == "__main__":
    main()
