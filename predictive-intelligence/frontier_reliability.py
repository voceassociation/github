"""VOCE Frontier research: causal, selective forecasts on synthetic telemetry.

This module has no device, patient, student, network, or actuator interface.
Quantile bands and rejection heuristics are research diagnostics, not safety
certification, medical thresholds, or operational instructions.
"""
from collections import Counter, deque
from dataclasses import dataclass
import hashlib
import json
import math
import random
import statistics as st

N = 240
EVAL_START = 120
CONTEXT = 16
CALIBRATION = 16
WINDOW = 48
DEVELOPMENT_SEEDS = (17, 31, 59, 83, 103)
CHECK_SEEDS = (137, 167, 199)
SEEDS = DEVELOPMENT_SEEDS + CHECK_SEEDS
SCENARIOS = ("clean", "regime_shift", "missing", "corrupt", "clock_fault")


@dataclass(frozen=True)
class Profile:
    signal: str
    unit: str
    base: float
    trend: float
    amplitude: float
    noise: float
    shift: float
    input_max: float


# All scales and limits below describe deliberately artificial test fixtures.
# None is a real device/patient specification or occupational threshold.
PROFILES = {
    "civil-drone": Profile("battery bench capacity proxy", "synthetic capacity units", 80, -.018, 1.2, .3, -5, 200),
    "autonomous-mobility": Profile("simulated sensor pipeline delay", "ms", 35, .008, 2.5, .8, 13, 200),
    "education-avatar": Profile("synthetic avatar delivery delay", "ms", 90, .015, 9, 2, 26, 500),
    "exoskeleton": Profile("device bench thermal proxy", "synthetic thermal units", 28, .02, 1.4, .35, 6, 100),
    "predictive-medicine": Profile("fictional cohort aggregate biomarker index", "dimensionless synthetic index", 50, .025, 2, .6, 9, 200),
}


def simulate(domain, scenario, seed):
    if domain not in PROFILES or scenario not in SCENARIOS or seed not in SEEDS:
        raise ValueError("Unknown fixed simulation fixture")
    p = PROFILES[domain]
    rng = random.Random(seed + 1009 * list(PROFILES).index(domain))
    clean = [round(p.base + p.trend*i + p.amplitude*math.sin(i*math.tau/32)
                   + rng.gauss(0, p.noise) + (p.shift if scenario == "regime_shift" and i >= 150 else 0), 6)
             for i in range(N)]
    observed = [{"slot": i, "value": x} for i, x in enumerate(clean)]
    faults = set()
    if scenario == "missing":
        for i in (145, 146, 147, 190, 191):
            observed[i]["value"] = None
            faults.add(i)
    if scenario == "corrupt":
        # Two unmistakably invalid values and two plausible-looking spikes.
        for i, value in ((145, p.input_max + 1), (165, -1),
                         (185, clean[185] + 12*p.noise), (205, clean[205] + 9*p.noise)):
            observed[i]["value"] = value
            faults.add(i)
    if scenario == "clock_fault":
        for i in (145, 180):
            observed[i]["slot"] = i - 1
            faults.add(i)
    return observed, clean, faults


def _valid(row, expected, p):
    if not isinstance(row, dict) or type(row.get("slot")) is not int or row["slot"] != expected:
        return False
    x = row.get("value")
    # Bound before isfinite to reject giant integers safely.
    return type(x) in (int, float) and 0 <= x <= p.input_max and math.isfinite(x)


def _candidate(h, losses):
    # Independent, low-cost forecasters; prior errors determine current weights.
    recent = h[-8:]
    differences = [b-a for a, b in zip(recent, recent[1:])]
    slope = st.median(differences)
    options = (h[-1], st.median(h[-3:]), st.median(h[-8:]), h[-1] + .5*slope)
    floor = min(losses)
    scale = max(1e-6, floor, st.median(abs(d) for d in differences))
    ws = [math.exp(-(loss-floor)/scale) for loss in losses]
    value = sum(w*x for w, x in zip(ws, options))/sum(ws)
    return value, options


def _shift(h):
    # Compare two disjoint history windows; no fault labels or future values.
    old, recent = h[-16:-4], h[-4:]
    noise = max(1e-6, st.median(abs(b-a) for a, b in zip(old, old[1:])))
    return abs(st.median(recent)-st.median(old)) > 6*noise


def _quantile(values):
    ordered = sorted(values)
    rank = min(len(ordered), math.ceil(.9*(len(ordered)+1)))
    return ordered[rank-1]


def decisions(domain, observations, *, guard_outliers=True):
    """A chronological, bounded simulation replay. The truth is not an input."""
    if domain not in PROFILES or not isinstance(observations, list) or len(observations) > N:
        raise ValueError("Only bounded synthetic fixtures are supported")
    p = PROFILES[domain]
    history = deque(maxlen=CONTEXT)
    residuals = deque(maxlen=WINDOW)
    losses = [0.0]*4
    output = []
    context_reason = "context"
    for i, row in enumerate(observations):
        forecast = baseline = band = None
        expert_values = None
        reason = context_reason
        if len(history) == CONTEXT:
            h = list(history)
            forecast, expert_values = _candidate(h, losses)
            # An output outside the artificial signal contract is not published.
            baseline = h[-1]
            if not 0 <= forecast <= p.input_max:
                reason = "forecast-outside-fixture"
            elif len(residuals) < CALIBRATION:
                reason = "calibration"
            elif _shift(h):
                reason = "regime-change"
            else:
                q = _quantile(residuals)
                band = (forecast-q, forecast+q)
                # Wide intervals are a research signal only, not a real limit.
                local_span = max(1e-6, max(h)-min(h))
                reason = "wide-interval" if 2*q > 4*local_span else "accepted"
        if i >= EVAL_START:
            output.append({"origin": i, "reason": reason, "forecast": forecast,
                           "baseline": baseline, "band": band})
        # Observe slot i only after recording its prior decision.
        if not _valid(row, i, p):
            history.clear()
            residuals.clear()
            losses = [0.0]*4
            context_reason = "context-after-invalid"
            continue
        val = row["value"]
        if guard_outliers and len(history) == CONTEXT:
            prior = list(history)
            scale = max(1e-6, st.median(abs(b-a) for a,b in zip(prior,prior[1:])))
            # Quarantine a surprising observation rather than training on it.
            # This can also reject a real regime change; measure that cost.
            expected = st.median(prior[-3:])
            if abs(val-expected) > 6*scale:
                history.clear()
                residuals.clear()
                losses = [0.0]*4
                context_reason = "context-after-outlier"
                continue
        if expert_values is not None:
            # Update even when a forecast is withheld, using observed data only.
            losses = [.85*old+.15*abs(pred-val) for old,pred in zip(losses,expert_values)]
            if forecast is not None:
                residuals.append(abs(forecast-val))
        history.append(val)
        if len(history) == CONTEXT:
            context_reason = "context"
    return output


def evaluate_fixture(domain, scenario, seed, *, guard_outliers=True):
    obs, clean, faults = simulate(domain, scenario, seed)
    trace = decisions(domain, obs, guard_outliers=guard_outliers)
    accepted = [r for r in trace if r["reason"] == "accepted"]
    # Fault labels and latent clean values enter only retrospective scoring.
    fault_context = [r for r in trace if any(i in faults for i in range(r["origin"]-CONTEXT,r["origin"]))]
    errors = [abs(r["forecast"]-clean[r["origin"]]) for r in accepted]
    baseline = [abs(r["baseline"]-clean[r["origin"]]) for r in accepted]
    covered = sum(r["band"][0] <= clean[r["origin"]] <= r["band"][1] for r in accepted)
    return {
        "requests": len(trace), "accepted": len(accepted),
        "reason_counts": dict(Counter(r["reason"] for r in trace)),
        "absolute_error_sum": sum(errors), "persistence_error_sum_same_origins": sum(baseline),
        "covered": covered, "interval_width_sum": sum(r["band"][1]-r["band"][0] for r in accepted),
        "fault_context_requests": len(fault_context),
        "fault_context_accepted": sum(r["reason"] == "accepted" for r in fault_context),
        "fixture_sha256": hashlib.sha256(json.dumps([obs,clean,sorted(faults)],sort_keys=True,separators=(",",":")).encode()).hexdigest(),
    }


def aggregate(rows):
    keys = ("requests","accepted","absolute_error_sum","persistence_error_sum_same_origins",
            "covered","interval_width_sum","fault_context_requests","fault_context_accepted")
    sums = {k:sum(r[k] for r in rows) for k in keys}
    n = sums["accepted"]
    counts = Counter()
    for r in rows:
        counts.update(r["reason_counts"])
    return {"requests":sums["requests"], "accepted":n, "abstained":sums["requests"]-n,
            "acceptance_fraction":n/sums["requests"], "reason_counts":dict(counts),
            "accepted_mae":sums["absolute_error_sum"]/n if n else None,
            "persistence_mae_same_origins":sums["persistence_error_sum_same_origins"]/n if n else None,
            "empirical_band_coverage":sums["covered"]/n if n else None,
            "mean_band_width":sums["interval_width_sum"]/n if n else None,
            "fault_context_requests":sums["fault_context_requests"],
            "fault_context_accepted":sums["fault_context_accepted"]}


def run():
    domains = {}
    for domain,p in PROFILES.items():
        modes = {}
        for scenario in SCENARIOS:
            fixtures = [evaluate_fixture(domain,scenario,seed) for seed in SEEDS]
            reference = [evaluate_fixture(domain,scenario,seed,guard_outliers=False) for seed in SEEDS]
            # The extra seeds were generated after designing the fixed guard;
            # this is a synthetic robustness check, not external validation.
            modes[scenario] = {"summary":aggregate(fixtures),"fixtures":fixtures,
                               "without_outlier_guard":aggregate(reference),
                               "additional_seed_check":aggregate(fixtures[len(DEVELOPMENT_SEEDS):]),
                               "additional_seed_check_without_guard":aggregate(reference[len(DEVELOPMENT_SEEDS):])}
        domains[domain] = {"signal":p.signal,"unit":p.unit,"scenarios":modes}
    return {"schema":"voce.frontier.reliability.v1","data_class":"synthetic-only",
            "scope":"non-actuating offline research; no patients, learners, real devices or safety thresholds",
            "provider_calls":0,"foundation_model_calls":0,"control_commands":0,
            "clinical_decisions":0,"learner_decisions":0,"promotion_authorized":False,
            "fixtures":len(PROFILES)*len(SCENARIOS)*len(SEEDS),
            "policies_per_fixture":2,"development_seeds":list(DEVELOPMENT_SEEDS),"additional_check_seeds":list(CHECK_SEEDS),
            "evaluation_requests_per_fixture":N-EVAL_START,"domains":domains}


if __name__ == "__main__":
    print(json.dumps(run(),indent=2,sort_keys=True,allow_nan=False))
