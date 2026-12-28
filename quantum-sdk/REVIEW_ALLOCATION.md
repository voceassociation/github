# Synthetic review allocation: feasibility before scoring

This prototype assigns each of 2–16 synthetic review tasks to one of two teams. Per-task allowed teams encode externally determined eligibility and conflict exclusions. Per-team capacities are hard constraints. Weighted edges express a preference to separate two tasks; the score sums the weights of separated pairs. This objective does not prove reviewer independence, legal compliance or the absence of conflicts. Eligibility input must be reviewed independently.

```python
from voce_quantum.placement import exact_best, best_sample
allowed = [(0,), (0, 1), (1,)]
capacities = (2, 2)
edges = [(0, 1, 2.0), (1, 2, 3.0), (0, 2, 1.0)]
reference = exact_best(allowed, edges, capacities)
# Qiskit bitstrings list task 0 on the right.
observed = best_sample({'100': 4, '000': 6}, allowed, edges, capacities)
print(reference, observed)
```

The exact method enumerates all assignments and returns a feasible maximum or an explicit no-solution error. It is exponential and capped at 16 tasks. The sampler method filters measured candidates through hard constraints and reports feasible and total shots; it returns an explicit error when none are feasible. An unconstrained QAOA sample is not a constrained optimizer, and postselection can fail or bias comparisons. Do not claim that a selected sample is optimal without comparing it to an exact reference. This package never sends data to a remote provider. Evaluate only synthetic inputs until privacy, third-party terms, and risk controls are approved.

Required before a differentiating Qiskit submission: identify actual users and inputs, compare against mature classical constraint optimization and established Qiskit projects using a held-out dataset, measure quality, feasibility, time and resource costs, document reproducibility and independently review limitations. No ranking or quantum advantage is claimed.
