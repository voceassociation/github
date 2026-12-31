import os
import unittest
import json
import time
import statistics
from multibackend import evaluate
from voce_qiskit import maxcut_circuit, observable
from qiskit.quantum_info import Statevector


def reference(n, edges, gamma, beta):
    state = Statevector.from_instruction(maxcut_circuit(n, edges, gamma, beta))
    return float(state.expectation_value(observable(n, edges)).real)

class CrossBackend(unittest.TestCase):
    def test_reference(self):
        provider = os.environ["VOCE_PROVIDER"]
        errors, adapter_times, reference_times = [], [], []
        evaluate(provider,2,[(0,1)],.3,.7)
        reference(2,[(0,1)],.3,.7)
        for n in range(2,9):
            edges = [(i,i+1) for i in range(n-1)]
            if n>2: edges.append((0,n-1))
            for gamma,beta in [(0,0),(.3,.7),(1.2,.4)]:
                start = time.perf_counter()
                actual = evaluate(provider,n,edges,gamma,beta)
                adapter_times.append(time.perf_counter()-start)
                start = time.perf_counter()
                expected = reference(n,edges,gamma,beta)
                reference_times.append(time.perf_counter()-start)
                errors.append(abs(actual-expected))
                self.assertAlmostEqual(actual,expected,places=6)
                print(provider,n,gamma,beta,abs(actual-expected),flush=True)
        print(json.dumps({"provider":provider,"cases":len(errors),"max_absolute_error":max(errors),
                          "adapter_median_seconds":statistics.median(adapter_times),
                          "reference_median_seconds":statistics.median(reference_times),
                          "scope":"local CPU; one warmup, end-to-end circuit and expectation; not comparative ranking"}))
