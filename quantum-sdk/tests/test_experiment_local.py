import unittest
from voce_quantum.experiment import run_experiment

class ExperimentTests(unittest.TestCase):
    def test_local_reproducibility(self):
        edges = [(0, 1, 2.0), (1, 2, 3.0), (0, 2, 1.0)]
        first = run_experiment(3, edges, seed=17, shots=128, maxiter=8)
        second = run_experiment(3, edges, seed=17, shots=128, maxiter=8)
        self.assertEqual(first['input_sha256'], second['input_sha256'])
        self.assertEqual(first['quantum'], second['quantum'])
        self.assertEqual(first['classical'], second['classical'])
        self.assertEqual(first['execution'], 'local-statevector')
        self.assertEqual(first['quantum']['exact_optimum'], 5)
        self.assertTrue(all(v >= 0 for v in first['elapsed_seconds'].values()))

    def test_limits(self):
        with self.assertRaises(ValueError):
            run_experiment(9, [])
        with self.assertRaises(ValueError):
            run_experiment(2, [(0,1,-1)])
