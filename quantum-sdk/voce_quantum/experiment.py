# SPDX-License-Identifier: Apache-2.0
"""Reproducible local QAOA versus classical baseline, synthetic inputs only."""
import hashlib
import json
import platform
import time
from importlib.metadata import version
from voce_quantum import solve
from voce_quantum.benchmark import compare
from voce_quantum.greedy import greedy_maxcut


def run_experiment(n, edges, *, seed=42, shots=128, maxiter=12):
    if type(n) is not int or not 2 <= n <= 8:
        raise ValueError('local experiment limited to 2..8 vertices')
    edges = list(edges)
    # Validate before hashing or invoking either solver.
    start = time.perf_counter()
    classical = greedy_maxcut(n, edges)
    classical_seconds = time.perf_counter() - start
    canonical = {'n': n, 'edges': sorted([list(e) for e in edges]), 'seed': seed,
                 'shots': shots, 'maxiter': maxiter, 'reps': 1}
    payload = json.dumps(canonical, sort_keys=True, separators=(',', ':'), allow_nan=False)
    start = time.perf_counter()
    quantum = solve(n, edges, reps=1, shots=shots, maxiter=maxiter, seed=seed)
    quantum_seconds = time.perf_counter() - start
    metrics = compare(n, edges, quantum['counts'])
    return {'schema': 'voce-agent-partition-experiment-v1', 'input': canonical,
            'input_sha256': hashlib.sha256(payload.encode()).hexdigest(),
            'environment': {'python': platform.python_version(), 'qiskit': version('qiskit')},
            'execution': 'local-statevector', 'quantum': metrics, 'classical': classical,
            'elapsed_seconds': {'quantum': quantum_seconds, 'classical': classical_seconds},
            'optimizer_success': quantum['optimizer_success'], 'optimizer_evaluations': quantum['evaluations']}
