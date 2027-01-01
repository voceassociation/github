# SPDX-License-Identifier: Apache-2.0
"""Local-only QAOA reference adapters; no remote jobs or credentials."""
from graph_validation import validate, validate_angles

def evaluate(provider, n, edges, gamma, beta):
    edges = validate(n, edges)
    validate_angles(gamma, beta)
    if provider == "pennylane":
        import pennylane as qml
        @qml.qnode(qml.device("default.qubit", wires=n))
        def circuit():
            for i in range(n): qml.Hadamard(wires=i)
            for a,b in edges: qml.IsingZZ(-gamma,wires=[a,b])
            for i in range(n): qml.RX(2*beta,wires=i)
            return [qml.expval(qml.PauliZ(a) @ qml.PauliZ(b)) for a,b in edges]
        zz = circuit()
    elif provider == "cirq":
        import math
        import numpy as np
        import cirq
        q = cirq.LineQubit.range(n)
        c = cirq.Circuit(cirq.H.on_each(*q))
        c.append(cirq.ZZPowGate(exponent=-gamma/math.pi, global_shift=-0.5)(q[a],q[b]) for a,b in edges)
        c.append(cirq.rx(2*beta)(v) for v in q)
        state = cirq.Simulator(dtype=np.complex128).simulate(c,qubit_order=q).final_state_vector
        probs = np.abs(state)**2
        ids = np.arange(2**n)
        zz = [float(probs @ (1-2*(((ids>>(n-1-a))^(ids>>(n-1-b)))&1))) for a,b in edges]
    elif provider == "tensorcircuit":
        import tensorcircuit as tc
        tc.set_backend("numpy")
        tc.set_dtype("complex128")
        c = tc.Circuit(n)
        for i in range(n): c.H(i)
        for a,b in edges:
            c.CNOT(a,b); c.rz(b,theta=-gamma); c.CNOT(a,b)
        for i in range(n): c.rx(i,theta=2*beta)
        zz = [complex(c.expectation_ps(z=[a,b])).real for a,b in edges]
    elif provider == "qibo":
        from qibo import Circuit, gates, set_backend
        set_backend("numpy")
        c = Circuit(n)
        for i in range(n): c.add(gates.H(i))
        for a,b in edges: c.add(gates.RZZ(a,b,theta=-gamma))
        for i in range(n): c.add(gates.RX(i,theta=2*beta))
        state = c().state()
        probs = [abs(value)**2 for value in state]
        zz = [sum(float(v)*(1 if ((i>>(n-1-a))&1)==((i>>(n-1-b))&1) else -1) for i,v in enumerate(probs)) for a,b in edges]
    elif provider == "braket":
        from braket.circuits import Circuit, Observable
        from braket.devices import LocalSimulator
        c = Circuit()
        for i in range(n): c.h(i)
        for a,b in edges: c.zz(a,b,-gamma)
        for i in range(n): c.rx(i,2*beta)
        for a,b in edges: c.expectation(Observable.Z() @ Observable.Z(),target=[a,b])
        zz = LocalSimulator().run(c,shots=0).result().values
    elif provider == "cudaq":
        import cudaq
        cudaq.set_target("qpp-cpu")
        k, angles = cudaq.make_kernel(list)
        q = k.qalloc(n)
        for i in range(n): k.h(q[i])
        for a,b in edges:
            k.cx(q[a],q[b]); k.rz(angles[0],q[b]); k.cx(q[a],q[b])
        for i in range(n): k.rx(angles[1],q[i])
        zz = [cudaq.observe(k,cudaq.spin.z(a)*cudaq.spin.z(b),[-float(gamma),2*float(beta)]).expectation() for a,b in edges]
    elif provider == "pyqpanda":
        import pyqpanda as pq
        machine = pq.CPUQVM()
        machine.init_qvm()
        try:
            q = machine.qAlloc_many(n)
            p = pq.QProg()
            for i in range(n): p << pq.H(q[i])
            for a,b in edges:
                p << pq.CNOT(q[a],q[b]) << pq.RZ(q[b],-gamma) << pq.CNOT(q[a],q[b])
            for i in range(n): p << pq.RX(q[i],2*beta)
            probs = machine.prob_run_list(p,q,-1)
            zz = [sum(float(v)*(1 if ((i>>a)&1)==((i>>b)&1) else -1) for i,v in enumerate(probs)) for a,b in edges]
        finally:
            machine.finalize()
    else:
        raise ValueError("Unknown local provider")
    return float(sum((1-float(v))/2 for v in zz))

