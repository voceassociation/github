# SPDX-License-Identifier: Apache-2.0
"""Deterministic multistart greedy MaxCut reference for nonnegative weights.

A local heuristic, not a global optimum or approximation guarantee.
"""
from math import isfinite


def greedy_maxcut(n, edges):
    if type(n) is not int or n < 2:
        raise ValueError('n must be an integer of at least 2')
    weights, seen = [], set()
    for edge in edges:
        if len(edge) != 3:
            raise ValueError('expected (u, v, weight)')
        a, b, w = edge
        if type(a) is not int or type(b) is not int or not 0 <= a < n or not 0 <= b < n or a == b:
            raise ValueError('invalid vertices')
        if type(w) not in (int, float) or not isfinite(w) or w < 0:
            raise ValueError('weights must be finite and nonnegative')
        pair = tuple(sorted((a, b)))
        if pair in seen:
            raise ValueError('duplicate edge')
        seen.add(pair)
        weights.append((a, b, float(w)))
    adj: list[list[tuple[int, float]]] = [[] for _ in range(n)]
    for a, b, w in weights:
        adj[a].append((b, w))
        adj[b].append((a, w))
    def evaluate(bits):
        return sum(w for a, b, w in weights if bits[a] != bits[b])
    candidates = []
    for root in range(n):
        bits = [-1] * n
        bits[root] = 0
        for offset in range(1, n):
            node = (root + offset) % n
            loss0 = sum(w for other, w in adj[node] if bits[other] == 1)
            loss1 = sum(w for other, w in adj[node] if bits[other] == 0)
            bits[node] = int(loss1 > loss0)
        # Each accepted flip strictly improves the cut; terminate on ties.
        while True:
            changed = False
            for node in range(n):
                gain = sum(w if bits[node] == bits[other] else -w for other, w in adj[node])
                if gain > 1e-12:
                    bits[node] = 1 - bits[node]
                    changed = True
            if not changed:
                break
        candidates.append((evaluate(bits), ''.join(map(str, bits))))
    value, assignment = max(candidates)
    return {'best_score': value, 'cut_vertex_order': assignment, 'starts': n,
            'method': 'cyclic-multistart-greedy-single-flip'}
