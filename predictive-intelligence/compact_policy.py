"""Causal CPU-only latency forecast shadow policy; no external dependencies."""
import math
import statistics

MIN_HISTORY = 32
MIN_CONTEXT = 96
CALIBRATION = 8
MIN_EVALUATION = 16
DECAY = 0.85


def _finite_latency(value):
    return type(value) in (int, float) and 0 <= value <= 600_000 and math.isfinite(value)


def _experts(h):
    return (
        h[-1],
        statistics.median(h[-3:]),
        statistics.median(h[-8:]),
        statistics.median(h[-16:]),
        statistics.median(h[-32:]),
        sum(v * 0.3 * 0.7**i for i, v in enumerate(reversed(h[-8:]))) / (1 - 0.7**8),
    )


def replay(values, *, min_context=MIN_CONTEXT, calibration=CALIBRATION):
    """Score a fixed exponentially discounted mixture on the same origins as Pulse.
    The policy is warmed using past context only; no model or network call is made.
    """
    if (type(min_context) is not int or type(calibration) is not int
            or min_context < MIN_HISTORY or calibration < 1
            or not isinstance(values, (list, tuple))
            or len(values) < min_context + calibration + MIN_EVALUATION
            or not all(_finite_latency(v) for v in values)):
        raise ValueError("Insufficient or invalid contiguous latency series")
    loss = [0.0] * 6
    trace = []
    for i in range(MIN_HISTORY, len(values)):
        predictions = _experts(values[i - MIN_HISTORY:i])
        # The smallest previous discounted loss sets a robust local scale.
        # Shift by the minimum for numerical stability. No future value is used.
        best = min(loss)
        scale = max(1.0, best)
        weights = [math.exp(-(v - best) / scale) for v in loss]
        total = sum(weights)
        forecast = sum(w * p for w, p in zip(weights, predictions)) / total
        truth = values[i]
        if i >= min_context + calibration:
            trace.append({"origin": i, "forecast": forecast, "actual": truth})
        loss = [DECAY * old + (1 - DECAY) * abs(p - truth)
                for old, p in zip(loss, predictions)]
    errors = [abs(t["forecast"] - t["actual"]) for t in trace]
    return {
        "policy": "compact-discounted-mixture-v1",
        "observations": len(trace),
        "mae": statistics.mean(errors),
        "rmse": math.sqrt(statistics.mean(e * e for e in errors)),
        "network_calls": 0,
        "model_inference_calls": 0,
        "trace": trace,
    }
