"""Comparable, cost-aware qualification of forecast evidence, never a release gate.

Only completed same-origin scores may earn a follow-up shadow experiment.
External leaderboard results and runtime budget do not grant deployment authority.
"""
import math

SIMPLE = ('median-8', 'median-3', 'ema-8')
MARGIN = 0.05


def _score(s, n):
    return (isinstance(s, dict) and type(s.get('n', n)) is int and s.get('n', n) == n
            and all(type(s.get(k)) in (int, float) and math.isfinite(s[k]) and s[k] >= 0
                    for k in ('mae', 'rmse')))


def qualify(result, model_names):
    """Compare both errors with the best simple scores independently.

    This is post-run evidence, not a look-ahead model selection rule.
    Require a 5% margin on both metrics; if either reference is zero,
    no positive improvement is possible. No automatic promotion.
    """
    n = result.get('observations')
    scores = result.get('model_scores', {})
    simple = {'last-value': result.get('baseline'), **{k: scores.get(k) for k in SIMPLE}}
    out = {'policy': 'dual-metric-research-gate-v1', 'observations': n,
           'margin': MARGIN, 'promotion_authorized': False,
           'network_calls': 0, 'additional_model_calls': 0, 'candidates': {}}
    if (type(n) is not int or n < 16 or not all(_score(s, n) for s in simple.values())
            or any(simple[k].get('n') != n for k in SIMPLE)):
        return {**out, 'status': 'insufficient-comparable-evidence'}
    best = {k: min(simple, key=lambda name: simple[name][k]) for k in ('mae', 'rmse')}
    ref = {k: simple[best[k]][k] for k in best}
    out.update(simple_reference=ref, simple_reference_model=best)
    for name in sorted(model_names):
        score = scores.get(name)
        if not _score(score, n) or score.get('n') != n or name in result.get('quarantined', []):
            out['candidates'][name] = {'status': 'incomplete-or-quarantined'}
            continue
        gains = {k: (1-score[k]/ref[k]) if ref[k] > 0 else None for k in best}
        passed = all(g is not None and g >= MARGIN for g in gains.values())
        out['candidates'][name] = {'status': 'replicate-in-shadow' if passed else 'keep-simple-reference',
                                  'relative_gain': gains}
    out['status'] = ('shadow-replication-recommended' if any(v['status']=='replicate-in-shadow' for v in out['candidates'].values())
                     else 'simple-reference-recommended')
    return out
