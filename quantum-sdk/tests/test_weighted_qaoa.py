# SPDX-License-Identifier: Apache-2.0
import pytest
from qiskit.quantum_info import Statevector
from qiskit.primitives import StatevectorEstimator, StatevectorSampler, BackendEstimatorV2, BackendSamplerV2
from qiskit.providers.fake_provider import GenericBackendV2
from voce_quantum import maxcut_circuit, observable, solve, exact_optimum

def test_depth_and_weight():
    for p in (1,2,4):
        assert maxcut_circuit(10,[(0,9,2.5)],p).num_parameters==2*p
    assert exact_optimum(3,[(0,1,2),(1,2,3),(0,2,1)])==5
    assert maxcut_circuit(3,[],2).num_parameters==4

def test_observable():
    op=observable(3,[(0,1,2),(1,2,3)])
    assert Statevector.from_label("010").expectation_value(op).real==5

def test_local_optimization():
    result=solve(3,[(0,1,2),(1,2,3)],2,estimator=StatevectorEstimator(),sampler=StatevectorSampler(seed=42),baseline=True,shots=512)
    assert result["best_score"]==result["exact_optimum"]==5
    assert sum(result["counts"].values())==512
    assert result["evaluations"]>1

def test_fake_backend():
    backend=GenericBackendV2(num_qubits=3,seed=42,noise_info=False)
    result=solve(3,[(0,1,2),(1,2,3)],backend=backend,estimator=BackendEstimatorV2(backend=backend),sampler=BackendSamplerV2(backend=backend),shots=128,maxiter=20)
    assert sum(result["counts"].values())==128
    assert 0<=result["best_score"]<=5

def test_validation():
    with pytest.raises(ValueError):
        maxcut_circuit(3,[(0,0)],2)
    with pytest.raises(ValueError):
        maxcut_circuit(3,[(0,1)],0)

def test_multistart_budget_and_repeatability():
    kwargs = dict(reps=1, shots=128, maxiter=40, starts=2, seed=42, baseline=True)
    a = solve(3,[(0,1,2),(1,2,3)],**kwargs)
    b = solve(3,[(0,1,2),(1,2,3)],**kwargs)
    assert a["evaluations"] <= 40
    assert a["counts"] == b["counts"]
    assert a["parameters"] == b["parameters"]
    assert a["best_score"] == a["exact_optimum"] == 5
    for starts in (0, True, 9, 8):
        with pytest.raises(ValueError):
            solve(3,[(0,1)],maxiter=8,starts=starts)

def test_direct_local_matches_explicit_estimator():
    edges = [(0,1,2),(1,2,3)]
    common = dict(shots=256, seed=42, maxiter=60)
    direct = solve(3,edges,**common)
    primitive = solve(3,edges,estimator=StatevectorEstimator(seed=42),**common)
    assert abs(direct["expectation"]-primitive["expectation"]) < 1e-6
    assert direct["best_score"] == primitive["best_score"]
