# SPDX-License-Identifier: Apache-2.0
"""Reproducible comparison of sampled cuts with classical baselines.

Scores measure separation of conflicting agents across two groups; they do not
prove operational independence or cryptographic separation.
"""
from itertools import product
from math import isfinite


def compare(n, edges, counts, *, max_exact_vertices=16):
    if type(n) is not int or n < 2:
        raise ValueError('n must be an integer of at least 2')
    if type(max_exact_vertices) is not int or not 2 <= max_exact_vertices <= 20:
        raise ValueError('max_exact_vertices must be between 2 and 20')
    if n > max_exact_vertices:
        raise ValueError('instance too large for exhaustive reference')
    normalized, seen = [], set()
    for edge in edges:
        if len(edge) != 3:
            raise ValueError('edges must contain two vertices and a weight')
        a, b, weight = edge
        if type(a) is not int or type(b) is not int or not 0 <= a < n or not 0 <= b < n or a == b:
            raise ValueError('invalid vertices')
        if type(weight) not in (int, float) or not isfinite(weight) or weight < 0:
            raise ValueError('weights must be finite non-negative numbers')
        pair = tuple(sorted((a, b)))
        if pair in seen:
            raise ValueError('duplicate edge')
        seen.add(pair)
        normalized.append((a, b, float(weight)))
    if not isinstance(counts, dict) or not counts:
        raise ValueError('counts must be a non-empty dictionary')
    for bits, frequency in counts.items():
        if not isinstance(bits, str) or len(bits) != n or set(bits) - {'0', '1'}:
            raise ValueError('invalid Qiskit bitstring')
        if type(frequency) is not int or frequency < 1:
            raise ValueError('counts must be positive integers')
    def score(bits):
        return sum(w for a, b, w in normalized if bits[a] != bits[b])
    optimum = max(score(bits) for bits in product((0, 1), repeat=n))
    evaluated = [(score(bits[::-1]), bits, frequency) for bits, frequency in counts.items()]
    best, best_bits, _ = max(evaluated, key=lambda x: (x[0], x[1]))
    shots = sum(counts.values())
    mean = sum(value * count for value, _, count in evaluated) / shots
    optimal_shots = sum(count for value, _, count in evaluated if abs(value - optimum) <= 1e-9)
    return {'shots': shots, 'best_cut_vertex_order': best_bits[::-1], 'best_score': best,
            'mean_score': mean, 'random_expected_score': sum(w for _, _, w in normalized) / 2,
            'exact_optimum': optimum, 'optimal_fraction': optimal_shots / shots}
