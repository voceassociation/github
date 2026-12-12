# SPDX-License-Identifier: Apache-2.0
import unittest
from qiskit.quantum_info import Statevector
from voce_qiskit import *
class TestQiskit(unittest.TestCase):
    def test_reference(self):
        for n,edges in [(2,[(0,1)]),(3,[(0,1),(1,2),(0,2)]),(4,[(0,1),(1,2),(2,3)])]:
            for gamma,beta in [(0,0),(.3,.7),(1.2,.4)]:
                qc=maxcut_circuit(n,edges,gamma,beta)
                p=Statevector.from_instruction(qc).probabilities()
                expected=sum(float(v)*cost([(i>>q)&1 for q in range(n)],edges) for i,v in enumerate(p))
                r=evaluate(n,edges,gamma,beta)
                self.assertAlmostEqual(r["expectation"],expected)
                self.assertLessEqual(expected,r["optimum"]+1e-9)
            self.assertAlmostEqual(evaluate(n,edges,0,0)["expectation"],len(edges)/2)
    def test_known(self):
        self.assertEqual(exact_optimum(3,[(0,1),(1,2),(0,2)]),2)
        self.assertEqual(exact_optimum(4,[(0,1),(1,2),(2,3)]),3)
    def test_gate(self):
        with self.assertRaises(PermissionError):
            runtime_sampler(None,2,[(0,1)],0,0)
        with self.assertRaises(ValueError):
            maxcut_circuit(2,[(0,1),(1,0)],0,0)

    def test_primitive(self):
        for n,edges in [(2,[(0,1)]),(8,[(i,i+1) for i in range(7)])]:
            self.assertAlmostEqual(evaluate_primitive(n,edges,.3,.7),evaluate(n,edges,.3,.7)["expectation"])
