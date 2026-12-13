# SPDX-License-Identifier: Apache-2.0
"""Experimental Qiskit integration for small unweighted MaxCut graphs."""
from itertools import product
from math import isfinite
from qiskit import QuantumCircuit
from qiskit.quantum_info import Statevector, SparsePauliOp

def validate(n, edges):
    if type(n) is not int or not 2 <= n <= 8:
        raise ValueError("Expected 2–8 vertices")
    result = []
    for a,b in edges:
        if type(a) is not int or type(b) is not int or not 0 <= a < n or not 0 <= b < n or a == b:
            raise ValueError("Invalid edge")
        edge = tuple(sorted((a,b)))
        if edge in result:
            raise ValueError("Duplicate edge")
        result.append(edge)
    return result

def maxcut_circuit(n, edges, gamma, beta):
    edges = validate(n, edges)
    if not isfinite(gamma) or not isfinite(beta):
        raise ValueError("Angles must be finite")
    qc = QuantumCircuit(n)
    qc.h(range(n))
    for a,b in edges:
        qc.rzz(-gamma,a,b)
    for q in range(n):
        qc.rx(2*beta,q)
    return qc

def cost(bits, edges):
    return sum(bits[a] != bits[b] for a,b in edges)

def exact_optimum(n, edges):
    edges = validate(n, edges)
    return max(cost(bits,edges) for bits in product((0,1),repeat=n))

def observable(n, edges):
    edges = validate(n, edges)
    terms = [("I"*n,len(edges)/2)]
    for a,b in edges:
        label = ["I"]*n
        label[n-1-a] = label[n-1-b] = "Z"
        terms.append(("".join(label),-0.5))
    return SparsePauliOp.from_list(terms)

def evaluate(n, edges, gamma, beta):
    edges = validate(n, edges)
    qc = maxcut_circuit(n,edges,gamma,beta)
    state = Statevector.from_instruction(qc)
    return {"expectation":float(state.expectation_value(observable(n,edges)).real),
            "optimum":exact_optimum(n,edges), "backend":"qiskit-statevector"}

def runtime_sampler(backend, n, edges, gamma, beta, shots=1024, *, allow_hardware=False):
    """Explicit opt-in; caller must independently verify quota and authorization."""
    if not allow_hardware:
        raise PermissionError("Hardware submission disabled by default")
    if type(shots) is not int or not 1 <= shots <= 4096:
        raise ValueError("Invalid shot count")
    from qiskit.transpiler.preset_passmanagers import generate_preset_pass_manager
    from qiskit_ibm_runtime import SamplerV2
    qc = maxcut_circuit(n,edges,gamma,beta)
    qc.measure_all()
    isa = generate_preset_pass_manager(backend=backend,optimization_level=1).run(qc)
    return SamplerV2(mode=backend).run([isa],shots=shots)

def evaluate_primitive(n, edges, gamma, beta):
    """Exact local V2 primitive, no cloud credentials or hardware."""
    from qiskit.primitives import StatevectorEstimator
    qc = maxcut_circuit(n,edges,gamma,beta)
    result = StatevectorEstimator().run([(qc,observable(n,edges))]).result()
    return float(result[0].data.evs)

def sample_local(n, edges, gamma, beta, shots=1024, *, seed=42):
    """Reproducible local Qiskit V2 sampling with classical reference; no cloud."""
    from qiskit.primitives import StatevectorSampler
    edges = validate(n, edges)
    if type(shots) is not int or not 1 <= shots <= 4096:
        raise ValueError("Invalid shot count")
    qc = maxcut_circuit(n, edges, gamma, beta)
    qc.measure_all()
    counts = StatevectorSampler(seed=seed).run([qc], shots=shots).result()[0].data.meas.get_counts()
    optimum = exact_optimum(n, edges)
    scores = [(cost(tuple(int(b) for b in bits[::-1]), edges), count)
              for bits, count in counts.items()]
    return {"backend": "qiskit-statevector-sampler-v2", "shots": shots,
            "counts": counts, "optimum": optimum,
            "mean_cut": sum(score * count for score, count in scores) / shots,
            "optimal_fraction": sum(count for score, count in scores if score == optimum) / shots}
