# SPDX-License-Identifier: Apache-2.0
"""Weighted MaxCut with injectable Qiskit V2 primitives."""
from itertools import product
from math import isfinite
from typing import Iterable, Sequence, TypedDict

import numpy as np
from scipy.optimize import minimize
from qiskit import QuantumCircuit
from qiskit.circuit import ParameterVector
from qiskit.quantum_info import SparsePauliOp, Statevector
from qiskit.primitives import StatevectorEstimator, StatevectorSampler
from qiskit.transpiler.preset_passmanagers import generate_preset_pass_manager

Edge = tuple[int, int] | tuple[int, int, float]
WeightedEdge = tuple[int, int, float]

class SolveResult(TypedDict):
    best_cut: str
    best_score: float
    expectation: float
    parameters: list[float]
    counts: dict[str, int]
    optimizer_success: bool
    optimizer_message: str
    evaluations: int

class SolveResultWithBaseline(SolveResult, total=False):
    exact_optimum: float

def validate(n: int, edges: Iterable[Edge]) -> list[WeightedEdge]:
    if type(n) is not int or n < 2:
        raise ValueError("n must be an integer >= 2")
    result: list[WeightedEdge] = []
    seen: set[tuple[int, int]] = set()
    for edge in edges:
        if len(edge) not in (2, 3):
            raise ValueError("Expected (u,v) or (u,v,weight)")
        a,b = edge[0], edge[1]
        w = float(edge[2]) if len(edge)==3 else 1.
        if type(a) is not int or type(b) is not int or not 0<=a<n or not 0<=b<n or a==b or not isfinite(w):
            raise ValueError("Invalid edge")
        pair = (min(a,b), max(a,b))
        if pair in seen:
            raise ValueError("Duplicate edge")
        seen.add(pair)
        result.append((*pair,w))
    return result

def score(bits: Sequence[int], edges: Iterable[WeightedEdge]) -> float:
    return sum(w for a,b,w in edges if bits[a]!=bits[b])

def exact_optimum(n: int, edges: Iterable[Edge], *, max_vertices: int = 20) -> float:
    edges=validate(n,edges)
    if n>max_vertices:
        raise ValueError("Optional exhaustive baseline exceeds configured limit")
    return max(score(bits,edges) for bits in product((0,1),repeat=n))

def observable(n: int, edges: Iterable[Edge]) -> SparsePauliOp:
    edges=validate(n,edges)
    terms=[("I"*n,sum(w for _,_,w in edges)/2)]
    for a,b,w in edges:
        label=["I"]*n
        label[n-1-a]=label[n-1-b]="Z"
        terms.append(("".join(label),-w/2))
    return SparsePauliOp.from_list(terms)

def maxcut_circuit(n: int, edges: Iterable[Edge], reps: int = 1) -> QuantumCircuit:
    edges=validate(n,edges)
    if type(reps) is not int or reps<1:
        raise ValueError("reps must be a positive integer")
    theta=ParameterVector("theta",2*reps)
    qc=QuantumCircuit(n)
    qc.h(range(n))
    for j in range(reps):
        # Keep gamma parameters present even for an empty graph.
        qc.global_phase -= theta[2*j]*sum(w for _,_,w in edges)/2
        for a,b,w in edges:
            qc.rzz(-w*theta[2*j],a,b)
        if not edges or all(w==0 for _,_,w in edges):
            qc.global_phase += theta[2*j]
        for q in range(n):
            qc.rx(2*theta[2*j+1],q)
    return qc

def solve(n: int, edges: Iterable[Edge], reps: int = 1, *,
          estimator=None, sampler=None, backend=None,
          initial_point: Sequence[float] | None = None, shots: int = 1024,
          seed: int = 42, maxiter: int = 100, baseline: bool = False,
          starts: int = 1) -> SolveResultWithBaseline:
    """Optimize expected cut, then return the highest-scoring sampled cut.
    Caller supplies authorized Runtime primitives and backend if desired.
    No remote service is created implicitly.
    """
    edges=validate(n,edges)
    if type(shots) is not int or shots<1 or type(maxiter) is not int or maxiter<1:
        raise ValueError("shots and maxiter must be positive integers")
    if type(starts) is not int or not 1 <= starts <= min(8, maxiter):
        raise ValueError("starts must be within 1..8 and total evaluation budget")
    if starts > 1 and maxiter // starts < 2*reps+2:
        raise ValueError("Insufficient evaluation budget per start")
    if baseline and n > 20:
        raise ValueError("Optional exhaustive baseline exceeds configured limit")
    if backend is not None and n > backend.num_qubits:
        raise ValueError("Graph exceeds backend qubit capacity")
    qc=maxcut_circuit(n,edges,reps)
    op=observable(n,edges)
    measured=qc.copy()
    measured.measure_all()
    params=list(qc.parameters)
    direct_local = estimator is None and backend is None
    est=estimator if estimator is not None else StatevectorEstimator(seed=seed)
    sam=sampler if sampler is not None else StatevectorSampler(seed=seed)
    if backend is not None:
        pm=generate_preset_pass_manager(backend=backend,optimization_level=1,seed_transpiler=seed)
        qc=pm.run(qc)
        op=op.apply_layout(qc.layout)
        measured=pm.run(measured)
    x0=np.asarray(initial_point if initial_point is not None else np.random.default_rng(seed).uniform(0.1,1.0,2*reps),dtype=float)
    if x0.shape!=(2*reps,) or not np.isfinite(x0).all():
        raise ValueError("Expected 2*reps finite initial parameters")
    def bind(circuit,x):
        values=dict(zip(params,x))
        return circuit.assign_parameters({p:values[p] for p in circuit.parameters})
    has_weight = any(w != 0 for _, _, w in edges)
    def objective(x):
        # A zero Hamiltonian has an exactly known expectation; V2 rejects empty observables.
        if not has_weight:
            return 0.0
        bound = bind(qc,x)
        if direct_local:
            return -float(Statevector.from_instruction(bound).expectation_value(op).real)
        return -float(np.asarray(est.run([(bound,op)]).result()[0].data.evs).item())
    # Optional fixed-budget multistart: never increases total evaluation budget.
    # Use one final sampler call, preserving explicit remote opt-in behavior.
    rng = np.random.default_rng(seed)
    rng.uniform(0.1,1.0,2*reps)  # preserve the original seeded first start
    candidates_opt = []
    remaining = maxiter
    for index in range(starts):
        allocation = remaining // (starts-index)
        point = x0 if index == 0 else rng.uniform(0.1,1.0,2*reps)
        opt_i = minimize(objective,point,method="COBYLA",options={"maxiter":allocation})
        candidates_opt.append(opt_i)
        remaining -= int(opt_i.nfev)
    opt = min(candidates_opt,key=lambda candidate: float(candidate.fun))
    total_evaluations = sum(int(candidate.nfev) for candidate in candidates_opt)
    counts=sam.run([bind(measured,opt.x)],shots=shots).result()[0].data.meas.get_counts()
    if not counts or sum(counts.values()) != shots:
        raise RuntimeError("Sampler returned an empty or incomplete result")
    if any(len(bits) != n or set(bits) - {"0", "1"} for bits in counts):
        raise RuntimeError("Sampler returned invalid measurement bitstrings")
    candidates=[(score(tuple(map(int,bits[::-1])),edges),bits) for bits in counts]
    best,bits=max(candidates)
    result: SolveResultWithBaseline={"best_cut":bits[::-1],"best_score":best,"expectation":-float(opt.fun),
            "parameters":opt.x.tolist(),"counts":counts,"optimizer_success":bool(opt.success),
            "optimizer_message":str(opt.message),"evaluations":total_evaluations}
    if baseline:
        result["exact_optimum"]=exact_optimum(n,edges)
    return result
