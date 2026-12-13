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

    def test_cross_language(self):
        import json, subprocess
        from math import pi
        for n in range(2,9):
            edges=[(i,i+1) for i in range(n-1)]
            if n>2: edges.append((0,n-1))
            job=json.dumps(dict(dataClass="synthetic",vertices=n,edges=edges))
            js=json.loads(subprocess.check_output(["node","--input-type=module","-e",
                "import {evaluate} from './voce_quantum_eval.mjs'; console.log(JSON.stringify(evaluate(JSON.parse(process.argv[1]))))",job],text=True))
            q=js["quantum"]
            state=Statevector.from_instruction(maxcut_circuit(n,edges,q["gamma"],q["beta"]))
            result=evaluate(n,edges,q["gamma"],q["beta"])
            self.assertEqual(result["optimum"],js["classical"]["optimum"])
            delta=abs(result["expectation"]-q["bestExpectedCut"])
            self.assertLess(delta,1e-6)
            prob=sum(float(p) for i,p in enumerate(state.probabilities()) if cost([(i>>k)&1 for k in range(n)],edges)==result["optimum"])
            self.assertLess(abs(prob-q["probabilityOfOptimalCut"]),1e-6)
            print(f"cross-language n={n} expectation_delta={delta:.3g}",flush=True)

    def test_ibm_runtime_local(self):
        from qiskit_ibm_runtime.fake_provider import FakeManilaV2
        job=runtime_sampler(FakeManilaV2(),2,[(0,1)],.3,.7,shots=128,allow_hardware=True)
        counts=job.result()[0].data.meas.get_counts()
        self.assertEqual(sum(counts.values()),128)
        print("IBM Runtime SamplerV2 fake backend: 128 shots, no hardware",flush=True)

    def test_local_sampler(self):
        for n, edges in [(2, [(0,1)]), (3, [(0,1),(1,2),(0,2)]), (8, [(0,7)])]:
            r = sample_local(n, edges, .3, .7, shots=256, seed=42)
            self.assertEqual(r, sample_local(n, edges, .3, .7, shots=256, seed=42))
            self.assertEqual(sum(r["counts"].values()), 256)
            self.assertTrue(0 <= r["mean_cut"] <= r["optimum"])
            self.assertTrue(0 <= r["optimal_fraction"] <= 1)
        with self.assertRaises(ValueError):
            sample_local(2, [(0,1)], 0, 0, shots=0)
