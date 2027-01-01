# SPDX-License-Identifier: Apache-2.0
from qiskit_ibm_runtime import EstimatorV2, SamplerV2
from qiskit_ibm_runtime.fake_provider import FakeManilaV2
from voce_quantum import solve

def test_ibm_runtime_local():
    backend = FakeManilaV2()
    estimator = EstimatorV2(mode=backend)
    sampler = SamplerV2(mode=backend)
    estimator.options.default_shots = 128
    result = solve(3, [(0,1,2),(1,2,3)], reps=2,
                   backend=backend, estimator=estimator, sampler=sampler,
                   shots=128, maxiter=12, baseline=True)
    assert sum(result["counts"].values()) == 128
    assert result["exact_optimum"] == 5
    assert 0 <= result["best_score"] <= 5
    assert len(result["parameters"]) == 4
    assert result["evaluations"] > 1
