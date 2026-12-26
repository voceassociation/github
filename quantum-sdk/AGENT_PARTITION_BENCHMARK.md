# Synthetic agent separation benchmark (research prototype)

This example models conflicting pairs of agents as non-negative weighted edges. A cut separates agents into two groups and scores the total weight of edges crossing the groups. This is a simplified benchmark: graph weights and a high cut score do not establish real independence, organizational controls, cryptographic separation, or quantum advantage. Do not enter secrets, operational topology or patient data.

```python
from voce_quantum import solve
from voce_quantum.benchmark import compare
edges = [(0, 1, 2.0), (1, 2, 3.0), (0, 2, 1.0)]  # synthetic
result = solve(3, edges, reps=1, shots=256, maxiter=20, seed=42)
print(compare(3, edges, result['counts']))
```

`compare` expects Qiskit bitstrings with vertex 0 at the right, and returns the best cut in vertex order, the observed mean, optimum fraction, exact optimum and uniform-random expected score. Exhaustive comparison is capped at 16 vertices by default, with an explicit hard maximum of 20; runtime remains exponential. This implementation does not prove utility beyond existing tools; validate against realistic authorized cases and independent classical and Qiskit-community baselines before claiming differentiation. Only positive shot frequencies and finite nonnegative weights are accepted.

## Deterministic classical heuristic

`voce_quantum.greedy.greedy_maxcut(n, edges)` runs cyclic multistart greedy assignment followed by strictly improving single-vertex flips. It accepts nonnegative finite weights, supports instances larger than the exact-reference cap, and returns the chosen partition and score. It is a classical heuristic, not an optimum guarantee. Compare identical graphs, budgets, seeds and wall-clock timings across methods; no comparative result is claimed without a recorded experiment.

## Reproducible CPU experiment

`voce_quantum.experiment.run_experiment(n, edges, seed=42, shots=128, maxiter=12)` runs the local Qiskit solver and deterministic classical heuristic on the same synthetic instance. It records a SHA-256 fingerprint of the canonical parameters, Python and Qiskit versions, comparison metrics, optimizer status, and separate elapsed times. Output is a Python dictionary suitable for JSON serialization. Input is capped at eight vertices because statevector simulation grows exponentially. Timing is environment-dependent; do not treat a single run as a performance comparison. No external service or hardware is used.
