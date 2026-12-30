# Copyright 2026 VOCE Association
# SPDX-License-Identifier: Apache-2.0
"""Dependency-free validation shared by the local Python QAOA adapters."""
from math import isfinite


def validate(n, edges):
    """Accept only bounded concrete graphs, matching the JavaScript limits."""
    if type(n) is not int or not 2 <= n <= 8:
        raise ValueError("Expected 2–8 vertices")
    if type(edges) not in (list, tuple) or not 1 <= len(edges) <= 28:
        raise ValueError("Expected 1–28 edges as a list or tuple")
    result = []
    seen = set()
    for pair in edges:
        if type(pair) not in (list, tuple) or len(pair) != 2:
            raise ValueError("Invalid edge")
        a, b = pair
        if type(a) is not int or type(b) is not int or not 0 <= a < n or not 0 <= b < n or a == b:
            raise ValueError("Invalid edge")
        edge = tuple(sorted((a, b)))
        if edge in seen:
            raise ValueError("Duplicate edge")
        seen.add(edge)
        result.append(edge)
    return result


def validate_angles(gamma, beta):
    """Reject nonnumeric or non-finite inputs and overflow in the RX angle."""
    if type(gamma) not in (int, float) or type(beta) not in (int, float):
        raise ValueError("Angles must be finite real numbers")
    try:
        valid = isfinite(gamma) and isfinite(beta) and isfinite(2 * beta)
    except (OverflowError, TypeError):
        valid = False
    if not valid:
        raise ValueError("Angles must be finite real numbers")
