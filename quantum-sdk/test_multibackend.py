import os
import unittest
from multibackend import evaluate
from voce_qiskit import evaluate as reference

class CrossBackend(unittest.TestCase):
    def test_reference(self):
        provider = os.environ["VOCE_PROVIDER"]
        for n in range(2,9):
            edges = [(i,i+1) for i in range(n-1)]
            if n>2: edges.append((0,n-1))
            for gamma,beta in [(0,0),(.3,.7),(1.2,.4)]:
                actual = evaluate(provider,n,edges,gamma,beta)
                expected = reference(n,edges,gamma,beta)["expectation"]
                self.assertAlmostEqual(actual,expected,places=6)
                print(provider,n,gamma,beta,abs(actual-expected),flush=True)
