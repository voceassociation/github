import unittest
from voce_quantum.placement import best_sample, exact_best, evaluate_assignment

class PlacementTests(unittest.TestCase):
    def test_exact_and_feasible_sample(self):
        allowed = [(0,), (0,1), (1,)]
        edges = [(0,1,2), (1,2,3), (0,2,1)]
        optimal = exact_best(allowed, edges, (2,2))
        self.assertEqual(optimal['assignment'], '001')
        self.assertEqual(optimal['separation_score'], 4)
        result = best_sample({'100': 4, '000': 6}, allowed, edges, (2,2))
        self.assertEqual(result['best']['assignment'], '001')
        self.assertEqual((result['feasible_shots'],result['total_shots']), (4,10))
    def test_infeasible(self):
        self.assertFalse(evaluate_assignment('00', [(0,), (1,)], [], (2,2))['feasible'])
        with self.assertRaises(ValueError):
            exact_best([(0,), (0,)], [], (1,2))
        with self.assertRaises(ValueError):
            best_sample({'00': 1}, [(0,), (1,)], [], (2,2))
    def test_invalid(self):
        with self.assertRaises(ValueError):
            exact_best([(0,1)]*2, [(0,1,float('nan'))], (2,2))
        with self.assertRaises(ValueError):
            best_sample({'11': True}, [(0,1)]*2, [], (2,2))

if __name__ == '__main__':
    unittest.main()
