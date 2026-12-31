# SPDX-License-Identifier: Apache-2.0
"""Synthetic two-team review partition with explicit feasibility checks.

Not an independence, security or conflict-of-interest certification.
"""
from itertools import product
from math import isfinite


def _validate(allowed, edges, capacities):
    n = len(allowed)
    if n < 2 or n > 16:
        raise ValueError('require 2..16 synthetic tasks')
    if len(capacities) != 2 or any(type(c) is not int or c < 0 for c in capacities):
        raise ValueError('capacities must be two nonnegative integers')
    for teams in allowed:
        if not teams or any(type(t) is not int or t not in (0, 1) for t in teams):
            raise ValueError('every task must allow team 0, team 1 or both')
        if len(set(teams)) != len(teams):
            raise ValueError('duplicate team')
    clean, seen = [], set()
    for edge in edges:
        if len(edge) != 3:
            raise ValueError('expected (u,v,weight)')
        a,b,w = edge
        if type(a) is not int or type(b) is not int or not 0 <= a < n or not 0 <= b < n or a == b:
            raise ValueError('invalid task index')
        if type(w) not in (int,float) or not isfinite(w) or w < 0:
            raise ValueError('weight must be finite and nonnegative')
        pair = tuple(sorted((a,b)))
        if pair in seen:
            raise ValueError('duplicate edge')
        seen.add(pair)
        clean.append((a,b,float(w)))
    return n, clean


def evaluate_assignment(assignment, allowed, edges, capacities):
    n, edges = _validate(allowed, edges, capacities)
    if not isinstance(assignment, str) or len(assignment) != n or set(assignment) - {'0','1'}:
        raise ValueError('assignment must be a vertex-order binary string')
    values = tuple(int(x) for x in assignment)
    loads = (values.count(0), values.count(1))
    violations = [i for i,t in enumerate(values) if t not in allowed[i]]
    over = [i for i in (0,1) if loads[i] > capacities[i]]
    score = sum(w for a,b,w in edges if values[a] != values[b])
    return {'assignment': assignment, 'feasible': not violations and not over,
            'ineligible_tasks': violations, 'over_capacity_teams': over,
            'loads': loads, 'separation_score': score}


def exact_best(allowed, edges, capacities):
    n, edges = _validate(allowed, edges, capacities)
    best = None
    for bits in product('01', repeat=n):
        r = evaluate_assignment(''.join(bits), allowed, edges, capacities)
        if r['feasible'] and (best is None or r['separation_score'] > best['separation_score']):
            best = r
    if best is None:
        raise ValueError('no feasible assignment')
    return best


def best_sample(counts, allowed, edges, capacities):
    n, edges = _validate(allowed, edges, capacities)
    if not isinstance(counts, dict) or not counts:
        raise ValueError('counts must be a nonempty dict')
    valid, feasible_shots, total_shots = [], 0, 0
    for bits,count in counts.items():
        if not isinstance(bits,str) or len(bits) != n or set(bits)-{'0','1'} or type(count) is not int or count < 1:
            raise ValueError('invalid sampler counts')
        total_shots += count
        r = evaluate_assignment(bits[::-1], allowed, edges, capacities)
        if r['feasible']:
            feasible_shots += count
            valid.append(r)
    if not valid:
        raise ValueError('no feasible samples')
    best = max(valid, key=lambda x: (x['separation_score'], x['assignment']))
    return {'best': best, 'feasible_shots': feasible_shots, 'total_shots': total_shots}
