"""Synthetic spatial dynamics and federated averaging demonstration.

This module does not use patient data or a physical robot. The 'target' domain is
synthetic and its generalisation gap is only a proxy for a Sim2Real concern.
"""

from __future__ import annotations

import hashlib
import json
import math
import random
from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class Configuration:
    seed: int = 37
    sites: int = 3
    examples_per_site: int = 32
    source_gain: float = 0.8
    target_gain: float = 0.6
    noise_amplitude: float = 0.01

    def validate(self) -> None:
        if not isinstance(self.seed, int) or isinstance(self.seed, bool):
            raise ValueError("seed must be an integer")
        if not 2 <= self.sites <= 20 or not 8 <= self.examples_per_site <= 10000:
            raise ValueError("site or example count outside demo bounds")
        if not all(math.isfinite(v) for v in (self.source_gain, self.target_gain, self.noise_amplitude)):
            raise ValueError("non-finite parameter")
        if not 0 < self.source_gain <= 2 or not 0 < self.target_gain <= 2:
            raise ValueError("gain outside demo bounds")
        if not 0 <= self.noise_amplitude <= 0.1:
            raise ValueError("noise outside demo bounds")


def observations(seed: int, count: int, gain: float, noise: float) -> list[tuple[float, float]]:
    """Local synthetic transition pairs (action, position delta after velocity)."""
    rng = random.Random(seed)
    return [
        (action := rng.uniform(-1, 1), gain * action + rng.uniform(-noise, noise))
        for _ in range(count)
    ]


def local_fit(rows: list[tuple[float, float]]) -> tuple[float, int]:
    """Fit one linear dynamics coefficient locally; raw rows are not returned."""
    if not rows:
        raise ValueError("empty local dataset")
    numerator = denominator = 0.0
    for action, delta in rows:
        if not math.isfinite(action) or not math.isfinite(delta):
            raise ValueError("non-finite observation")
        numerator += action * delta
        denominator += action * action
    if denominator <= 1e-12:
        raise ValueError("unidentifiable dynamics")
    return numerator / denominator, len(rows)


def aggregate(updates: list[tuple[float, int]]) -> float:
    """Sample-weighted FedAvg of model coefficients, without secure aggregation."""
    if len(updates) < 2:
        raise ValueError("at least two site updates required")
    for coefficient, count in updates:
        if not math.isfinite(coefficient) or isinstance(count, bool) or not isinstance(count, int) or count <= 0:
            raise ValueError("invalid site update")
    total = sum(count for _, count in updates)
    return sum(coefficient * count for coefficient, count in updates) / total


def rmse(coefficient: float, rows: list[tuple[float, float]]) -> float:
    if not rows or not math.isfinite(coefficient):
        raise ValueError("invalid evaluation input")
    return math.sqrt(sum((coefficient * action - delta) ** 2 for action, delta in rows) / len(rows))


def run(config: Configuration = Configuration()) -> dict:
    config.validate()
    # The coordinator receives only coefficient/count pairs. This is not a
    # privacy guarantee: model updates may reveal information in real settings.
    updates = [
        local_fit(observations(config.seed + site, config.examples_per_site,
                               config.source_gain + (site - (config.sites - 1) / 2) * 0.01,
                               config.noise_amplitude))
        for site in range(config.sites)
    ]
    coefficient = aggregate(updates)
    source = observations(config.seed + 1000, 64, config.source_gain, config.noise_amplitude)
    target = observations(config.seed + 2000, 64, config.target_gain, config.noise_amplitude)
    source_rmse = rmse(coefficient, source)
    target_rmse = rmse(coefficient, target)
    baseline_rmse = rmse(0.0, target)
    config_json = json.dumps(asdict(config), sort_keys=True, separators=(",", ":"))
    return {
        "status": "synthetic_research_demo",
        "dataset": "generated_2d_motion_transitions_no_patient_data",
        "model": "one_coefficient_spatial_dynamics",
        "federation": "local_least_squares_then_sample_weighted_fedavg",
        "privacy": "no_raw_rows_transmitted_in_demo; no_secure_aggregation_or_differential_privacy",
        "evaluation": "held_out_synthetic_source_and_shifted_target; not_real_world_sim2real",
        "config_sha256": hashlib.sha256(config_json.encode()).hexdigest(),
        "sites": config.sites,
        "samples_per_site": config.examples_per_site,
        "federated_gain": round(coefficient, 8),
        "source_rmse": round(source_rmse, 8),
        "shifted_target_rmse": round(target_rmse, 8),
        "shifted_target_zero_gain_baseline_rmse": round(baseline_rmse, 8),
        "synthetic_generalisation_gap_rmse": round(target_rmse - source_rmse, 8),
    }


if __name__ == "__main__":
    print(json.dumps(run(), sort_keys=True))
