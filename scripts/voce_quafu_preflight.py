#!/usr/bin/env python3
"""Read-only QUAFU preflight for a bounded VOCE synthetic circuit.

This module intentionally has no hardware submission path. Task quota is not a
monetary budget; a separately enforceable provider price cap is not verified.
"""
import argparse
import json
import math
import os
from pathlib import Path
import sys

SHOTS = 1024
TARGETS = ("Baihua", "Dongling", "Shenglian")
MAX_ROUTE_BYTES = 16384


def _integer(value, lower=0):
    return isinstance(value, int) and not isinstance(value, bool) and value >= lower


def validated_route(route):
    if not isinstance(route, dict) or route.get("schema") != "voce.quantum.gateway.v1":
        raise ValueError("Coordinator route required")
    if route.get("requestedProvider") != "quafu" or route.get("executedProvider") != "local-cpu":
        raise ValueError("QUAFU local reference required")
    if route.get("remoteSubmission") is not False or route.get("providerCalls") != 0:
        raise ValueError("Route must not have made a provider call")
    ref = route.get("reference")
    if not isinstance(ref, dict) or ref.get("schema") != "voce.quantum.evaluation.v1":
        raise ValueError("Verified VOCE reference required")
    n = ref.get("vertices")
    edges = ref.get("edges")
    if ref.get("dataClass") not in ("public", "synthetic") or ref.get("problem") != "unweighted-maxcut":
        raise ValueError("Only public or synthetic MaxCut graphs allowed")
    if not _integer(n, 2) or n > 4 or not isinstance(edges, list) or not edges or len(edges) > 6:
        raise ValueError("Only 2-4 vertex bounded graphs allowed")
    seen = set()
    for edge in edges:
        if not isinstance(edge, list) or len(edge) != 2 or any(not _integer(v) or v >= n for v in edge) or edge[0] == edge[1]:
            raise ValueError("Invalid graph edge")
        key = tuple(sorted(edge))
        if key in seen:
            raise ValueError("Duplicate graph edge")
        seen.add(key)
    circuit = route.get("portableCircuit")
    if not isinstance(circuit, dict) or circuit.get("format") != "OpenQASM 2.0":
        raise ValueError("OpenQASM 2.0 required")
    qasm = circuit.get("text")
    if not isinstance(qasm, str) or len(qasm) > 4096:
        raise ValueError("Invalid circuit")
    lines = qasm.splitlines()
    expected_header = ["OPENQASM 2.0;", 'include "qelib1.inc";', f"qreg q[{n}];", f"creg c[{n}];"]
    if lines[:4] != expected_header or len(lines) != 4 + n + 3 * len(edges) + n + n:
        raise ValueError("Unexpected circuit shape")
    pos = 4
    for i in range(n):
        if lines[pos] != f"h q[{i}];":
            raise ValueError("Unexpected preparation")
        pos += 1
    gamma = ref.get("quantum", {}).get("gamma")
    beta = ref.get("quantum", {}).get("beta")
    if any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) for v in (gamma, beta)):
        raise ValueError("Invalid QAOA angles")
    for a, b in edges:
        if lines[pos:pos + 3] != [f"cx q[{a}],q[{b}];", f"rz({-gamma}) q[{b}];", f"cx q[{a}],q[{b}];"]:
            raise ValueError("Unexpected QAOA cost layer")
        pos += 3
    for i in range(n):
        if lines[pos] != f"rx({2 * beta}) q[{i}];":
            raise ValueError("Unexpected mixer")
        pos += 1
    for i in range(n):
        if lines[pos] != f"measure q[{i}] -> c[{i}];":
            raise ValueError("Unexpected measurements")
        pos += 1
    return n, qasm


def preflight(client, target, qubits):
    if target not in TARGETS:
        raise ValueError("Target must be a named approved real device")
    client.whoami()
    real = client.stats().get("quota", {}).get("real")
    if not isinstance(real, dict) or any(not _integer(real.get(k)) for k in ("used", "remaining", "hard_limit", "limit")):
        raise RuntimeError("Real-device quota unavailable")
    if real["remaining"] < 1 or real["used"] >= real["hard_limit"] or real["used"] >= real["limit"]:
        raise RuntimeError("Real-device free task quota exhausted")
    rows = client.devices()
    if not isinstance(rows, list):
        raise RuntimeError("Device metadata unavailable")
    matches = [row for row in rows if isinstance(row, dict) and row.get("name") == target]
    if len(matches) != 1:
        raise RuntimeError("Named target unavailable")
    row = matches[0]
    limits = row.get("limits")
    if row.get("kind") != "real" or row.get("paradigm") != "gate" or row.get("status") != "online" or not isinstance(limits, dict):
        raise RuntimeError("Named real device not online with limits")
    if not _integer(row.get("n_qubits"), qubits) or any(not _integer(limits.get(k), 1) for k in ("max_qubits", "min_shots", "max_shots", "shots_step", "max_tasks_per_job")):
        raise RuntimeError("Device limits unavailable")
    if limits.get("method") != "hardware" or qubits > limits["max_qubits"] or not (limits["min_shots"] <= SHOTS <= limits["max_shots"]) or SHOTS % limits["shots_step"]:
        raise RuntimeError("Device does not permit bounded circuit")
    return {"remainingBefore": real["remaining"], "usedBefore": real["used"], "target": target, "shots": SHOTS}


def execute(route, target, client=None):
    qubits, qasm = validated_route(route)
    result = {"status": "local-plan-only", "target": target, "shots": SHOTS,
              "remoteSubmission": False, "providerCalls": 0, "qubits": qubits,
              "dataClass": route["reference"]["dataClass"], "problem": "unweighted-maxcut",
              "circuitBytes": len(qasm.encode("utf-8")), "hardwareSubmissionEnabled": False,
              "reason": "Provider cost and enforceable monetary ceiling unverified"}
    if client is not None:
        result.update(preflight(client, target, qubits))
        result["status"] = "read-only-preflight-passed"
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("route_file")
    parser.add_argument("--target", choices=TARGETS, required=True)
    parser.add_argument("--probe", action="store_true", help="Read identity, quota, and target metadata only")
    args = parser.parse_args()
    path = Path(args.route_file)
    try:
        if path.stat().st_size > MAX_ROUTE_BYTES:
            raise ValueError("Route file too large")
        route = json.loads(path.read_text(encoding="utf-8"))
        if args.probe:
            import quafu
            key = os.environ.get("QUAFU_API_KEY")
            if not key:
                raise RuntimeError("QUAFU key unavailable")
            result = execute(route, args.target, quafu.Client(api_key=key))
        else:
            result = execute(route, args.target)
        print(json.dumps(result))
    except Exception as exc:
        # SDK exceptions can include credentials or account details; don't print messages.
        print(json.dumps({"status": "failed-closed", "errorType": type(exc).__name__, "remoteSubmission": False, "providerCalls": 0}))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
