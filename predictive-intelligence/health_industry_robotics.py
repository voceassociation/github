"""VOCE Health Industry Robotics: local synthetic integration pilot.

No input telemetry, patient records, robot commands or network requests.
Optional reviewed forecasting checkpoints run without provider credentials.
"""
import argparse
import hashlib
import json
import math
import random
import statistics
import subprocess
from pathlib import Path

from adaptive_forecast import evaluate
from chinese_forecasters import forecast, load_local_predictor

ROOT = Path(__file__).resolve().parents[1]
MODELS = {"time-moe-50m": "TimeMoE-50M", "timer-base-84m": "timer-base-84m"}
SCENARIOS = {
    "health-operations": (60, 0.09, 12, 8),
    "industrial-maintenance": (30, 0.16, 4, 12),
    "robotic-logistics": (45, 0.04, 8, -10),
    "mobility-fleet-demand": (80, 0.11, 18, -15),
    "exoskeleton-equipment-utilization": (12, 0.02, 3, 5),
    "travel-ota-demand": (100, 0.25, 25, -30),
    "energy-load": (150, 0.18, 32, 20),
    "water-network-demand": (70, 0.06, 10, 9),
}
# Hypothetical shared-resource conflict graphs, not routes or schedules.
GRAPHS = {
    "health-operations": [[0,1],[0,2],[1,3],[2,3],[0,3]],
    "industrial-maintenance": [[0,1],[1,2],[2,3],[0,3],[1,3]],
    "robotic-logistics": [[0,1],[1,2],[2,3],[0,3],[0,2]],
    "mobility-fleet-demand": [[0,1],[0,2],[1,3],[2,3],[0,3]],
    "exoskeleton-equipment-utilization": [[0,1],[1,2],[2,3],[0,3],[1,3]],
    "travel-ota-demand": [[0,1],[1,2],[2,3],[0,3],[0,2]],
    "energy-load": [[0,1],[0,2],[1,3],[2,3],[0,3]],
    "water-network-demand": [[0,1],[1,2],[2,3],[0,3],[1,3]],
}


def synthetic_series(name):
    base, trend, amplitude, shift = SCENARIOS[name]
    rng = random.Random(20261231 + list(SCENARIOS).index(name))
    return [round(base + trend*i + amplitude*math.sin(i*math.tau/24)
                  + rng.gauss(0, .7) + (shift if i >= 144 else 0), 6)
            for i in range(160)]


def quantum_reference(name):
    # Use the existing VOCE JavaScript SDK; no external job submission.
    job = {"dataClass": "synthetic", "vertices": 4, "edges": GRAPHS[name]}
    script = ("import {evaluate} from './quantum-sdk/voce_quantum_eval.mjs'; "
              "console.log(JSON.stringify(evaluate(JSON.parse(process.argv[1]))));")
    import os
    env = {k: os.environ[k] for k in ("PATH", "SYSTEMROOT") if k in os.environ}
    run = subprocess.run(["node", "--input-type=module", "-e", script, json.dumps(job)],
                         cwd=ROOT, capture_output=True, text=True, check=True,
                         timeout=15, env=env)
    receipt = json.loads(run.stdout)
    if receipt.get("status") != "local-simulation-completed" or receipt["compute"]["cloudCalls"] != 0:
        raise RuntimeError("Unexpected SDK result")
    return receipt


def load_models(directory, reviewed):
    if not reviewed:
        raise ValueError("Explicit reviewed checkpoint authorization required")
    # Never run custom model code in a credential-bearing or online runtime.
    import os
    if any(k in os.environ for k in ("IBM_QUANTUM_API_KEY", "HF_TOKEN", "GITHUB_TOKEN",
                                      "AWS_ACCESS_KEY_ID", "DASHSCOPE_API_KEY")):
        raise ValueError("Use isolated credential-free model runtime")
    if os.environ.get("HF_HUB_OFFLINE") != "1" or os.environ.get("TRANSFORMERS_OFFLINE") != "1":
        raise ValueError("Offline model flags required; also disable network externally")
    import torch
    torch.set_num_threads(2)
    torch.manual_seed(20261231)
    out = {}
    for name, folder in MODELS.items():
        p = load_local_predictor(directory/folder, model=name, reviewed_custom_code=True)
        out[name] = lambda history, model=name, predictor=p: forecast(model, history, 1, predictor=predictor)[0]
    return out


def run_pilot(model_experts=None, *, reference=quantum_reference):
    results = {}
    for name in SCENARIOS:
        series = synthetic_series(name)
        experts = {"last-value": lambda h: h[-1], "linear-trend": lambda h: 2*h[-1]-h[-2]}
        if model_experts is not None:
            if set(model_experts) != set(MODELS):
                raise ValueError("Both pinned forecasters required")
            experts.update(model_experts)
        output = evaluate(series, experts, min_train=128, season=24, calibration=8, window=24)
        trace = output.pop("trace")
        per_model = {}
        for model in experts:
            errors = [abs(t["experts"][model]-t["actual"]) for t in trace if model in t["experts"]]
            per_model[model] = {"observations": len(errors),
                                "mae": statistics.mean(errors) if errors else None,
                                "selected": sum(t["expert"] == model for t in trace)}
        results[name] = {"forecast": output, "experts": per_model,
                         "synthetic_series_sha256": hashlib.sha256(json.dumps(series).encode()).hexdigest(),
                         "quantum_sdk": reference(name)}
    return {"schema": "voce.health-industry-robotics.pilot.v1", "data_class": "synthetic",
            "scope": "offline research only; no clinical decision or actuator control",
            "model_mode": "reviewed-local-checkpoints" if model_experts is not None else "classical-baselines-only",
            "historical_model_evidence": "predictive-intelligence/benchmark-evidence-2026-12-30.json",
            "mcp": {"endpoint":"https://voce.life/mcp", "scope":"public research search/fetch",
                    "live_probe":"run existing tests/mcp-public-probe.mjs separately"},
            "ibm": {"mode":"no new hardware jobs", "read_only_probe":"existing voce-ibm-quantum-access.yml",
                    "hardware_verified_in_this_run":False},
            "provider_calls":0, "robot_commands":0, "results":results}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models-dir", type=Path)
    parser.add_argument("--reviewed-custom-code", action="store_true")
    args = parser.parse_args()
    if args.reviewed_custom_code and args.models_dir is None:
        parser.error("--models-dir required")
    experts = load_models(args.models_dir, args.reviewed_custom_code) if args.models_dir else None
    report = run_pilot(experts)
    print(json.dumps(report, indent=2, allow_nan=False))
    if any(r["forecast"]["quarantined"] for r in report["results"].values()):
        raise SystemExit("Incomplete pilot: quarantined experts")


if __name__ == "__main__":
    main()
