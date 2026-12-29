# SPDX-License-Identifier: Apache-2.0
from types import SimpleNamespace
import math
import pytest
from qiskit.providers.fake_provider import GenericBackendV2
from voce_quantum import solve, maxcut_circuit, exact_optimum, validate

@pytest.mark.parametrize("n", [10,12,16])
def test_larger_weighted_graph(n):
    edges = [(i, i+1, 1.0 + i/10) for i in range(n-1)]
    result = solve(n, edges, reps=1, shots=128, maxiter=12, seed=42)
    assert len(result["best_cut"]) == n
    assert sum(result["counts"].values()) == 128
    assert 0 <= result["best_score"] <= sum(w for _,_,w in edges) + 1e-9
    assert math.isfinite(result["expectation"])

@pytest.mark.parametrize("edges,expected", [([],0), ([(0,1,0)],0), ([(0,1,-2)],0)])
def test_degenerate_graph(edges, expected):
    result = solve(2,edges,shots=256,maxiter=15,baseline=True)
    assert result["exact_optimum"] == expected
    assert result["best_score"] == expected

@pytest.mark.parametrize("n,edges", [(1,[]),(True,[]),(3,[(0,1,2,3)]),
    (3,[(0,3)]),(3,[(0,1,float("nan"))]),(3,[(0,1),(1,0)])])
def test_invalid_graph(n,edges):
    with pytest.raises(ValueError):
        validate(n,edges)

@pytest.mark.parametrize("kwargs", [{"shots":0},{"maxiter":0},{"initial_point":[0]},
    {"initial_point":[float("inf"),0]}])
def test_invalid_solver_options(kwargs):
    with pytest.raises(ValueError):
        solve(3,[(0,1)],**kwargs)

def test_baseline_and_capacity():
    with pytest.raises(ValueError):
        exact_optimum(21,[])
    with pytest.raises(ValueError):
        solve(21,[],baseline=True)
    with pytest.raises(ValueError):
        solve(4,[],backend=GenericBackendV2(num_qubits=3))

class BrokenSampler:
    def __init__(self, counts):
        self.counts = counts
    def run(self, pubs, *, shots):
        return SimpleNamespace(result=lambda: [
            SimpleNamespace(data=SimpleNamespace(meas=SimpleNamespace(get_counts=lambda: self.counts)))
        ])

@pytest.mark.parametrize("counts", [{}, {"00":1}, {"0x":8}, {"000":8}])
def test_invalid_sampler_response(counts):
    with pytest.raises(RuntimeError):
        solve(2,[(0,1)],shots=8,maxiter=8,sampler=BrokenSampler(counts))

def test_parameterized_circuit():
    assert maxcut_circuit(4,[(0,1,2.5)],4).num_parameters == 8
