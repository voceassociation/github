# VOCE Quantum Python workflow (0.2.0 development)
Install from this directory: `python -m pip install ".[test,runtime]"`.
Run `python -m pytest tests -v`.
The existing JavaScript reference is unchanged; its small-graph limits do not apply to this Python API.

```python
from voce_quantum import solve
edges = [(0,1,2.0),(1,2,3.0),(0,2,1.0)]
print(solve(3, edges, reps=2, baseline=True))
```

The solver builds a parameterized circuit, maximizes the weighted cut expectation with SciPy COBYLA and a V2 Estimator, then samples using a V2 Sampler. The result includes the best observed cut (vertex 0 first), score, expectation, parameters, counts and optimizer status. The optional exact baseline is exponential and limited separately. Simulation and hardware resources still constrain usable graph sizes.

## Backend-aware workflow
```python
from qiskit.providers.fake_provider import GenericBackendV2
from qiskit.primitives import BackendEstimatorV2, BackendSamplerV2
from voce_quantum import solve
backend = GenericBackendV2(num_qubits=3, seed=42, noise_info=False)
print(solve(3, [(0,1,2),(1,2,3)], reps=2, backend=backend,
    estimator=BackendEstimatorV2(backend=backend),
    sampler=BackendSamplerV2(backend=backend), shots=256))
```
The transpiler uses the supplied backend and applies the resulting layout to the observable. Runtime EstimatorV2 and SamplerV2 can be injected with an authorized backend or session; the caller is responsible for quota and costs. No hardware results or advantage claims are made. See tests for executable examples.
