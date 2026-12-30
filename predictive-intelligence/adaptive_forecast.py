"""Causal expert selection, with a seasonal baseline and empirical error bands."""
import math
import statistics
from collections import deque


def evaluate(values, experts, *, min_train=24, season=1, calibration=12, window=32, alpha=0.1):
    """One-step prequential evaluation. All selection and bands precede observation.

    Predictors accept a copy of the past and return a single finite scalar.
    Each expert's loss is measured on all origins; failed experts are quarantined.
    Empirical intervals are descriptive, not a guarantee under distribution shift.
    """
    if not isinstance(values, (list, tuple)) or not all(type(x) in (int,float) and math.isfinite(x) for x in values):
        raise ValueError('Expected finite ordered series')
    if not all(type(v) is int for v in (min_train, season, calibration, window)) or not (1 <= season <= min_train < len(values) and 2 <= calibration <= window and len(values)-min_train > calibration and 0 < alpha < 1):
        raise ValueError('Invalid evaluation parameters')
    if not experts or 'seasonal-naive' in experts or not all(isinstance(k,str) and callable(v) for k,v in experts.items()):
        raise ValueError('Invalid experts')
    methods = {'seasonal-naive': lambda h: h[-season], **experts}
    errors = {name: deque(maxlen=window) for name in methods}
    quarantined = set()
    residuals = deque(maxlen=window)
    traces = []
    for i in range(min_train, len(values)):
        predictions = {}
        for name, fn in methods.items():
            if name in quarantined: continue
            try:
                p = fn(list(values[:i]))
                if type(p) not in (int,float) or not math.isfinite(p): raise ValueError('non-finite prediction')
                predictions[name] = p
            except Exception:
                if name == 'seasonal-naive': raise
                quarantined.add(name)
        # Among successfully evaluated experts, pick by past rolling MAE only.
        selected = min(predictions, key=lambda k: statistics.mean(errors[k]) if errors[k] else math.inf)
        if i-min_train < calibration: selected = 'seasonal-naive'
        p = predictions[selected]
        # Empirical upper quantile of prior absolute errors of the selected policy.
        q = None
        if len(residuals) >= calibration:
            ordered = sorted(residuals)
            rank = min(len(ordered), math.ceil((len(ordered)+1)*(1-alpha)))
            q = ordered[rank-1]
        truth = values[i]
        if i-min_train >= calibration:
            traces.append({'origin':i, 'expert':selected,'forecast':p,'actual':truth,
                           'baseline':predictions['seasonal-naive'], 'lower':p-q,'upper':p+q,
                           'experts':dict(predictions)})
        for name, pred in predictions.items(): errors[name].append(abs(truth-pred))
        residuals.append(abs(truth-p))
    def metrics(key):
        residual = [t[key]-t['actual'] for t in traces]
        return {'mae':statistics.mean(map(abs,residual)), 'rmse':math.sqrt(statistics.mean(e*e for e in residual))}
    return {'observations':len(traces),'policy':metrics('forecast'),'baseline':metrics('baseline'),
            'empirical_coverage':statistics.mean(t['lower'] <= t['actual'] <= t['upper'] for t in traces),
            'mean_interval_width':statistics.mean(t['upper']-t['lower'] for t in traces),
            'quarantined':sorted(quarantined),'trace':traces}
