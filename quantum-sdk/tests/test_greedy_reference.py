import unittest
from voce_quantum.greedy import greedy_maxcut
from voce_quantum.benchmark import compare

class GreedyTests(unittest.TestCase):
    def test_weighted_known_and_deterministic(self):
        edges = [(0, 1, 2.0), (1, 2, 3.0), (0, 2, 1.0)]
        result = greedy_maxcut(3, edges)
        self.assertEqual(result, greedy_maxcut(3, list(reversed(edges))))
        self.assertEqual(result['best_score'], 5.0)
        bits = result['cut_vertex_order'][::-1]
        self.assertEqual(compare(3, edges, {bits: 1})['exact_optimum'], 5.0)

    def test_large_and_empty(self):
        self.assertEqual(greedy_maxcut(25, [])['best_score'], 0)
        chain = [(i, i+1, 1) for i in range(24)]
        self.assertEqual(greedy_maxcut(25, chain)['best_score'], 24)

    def test_invalid(self):
        for edges in [[(0,1,-1)], [(0,1,float('nan'))], [(0,1,1),(1,0,1)], [(0,2,1)]]:
            with self.subTest(edges=edges), self.assertRaises(ValueError):
                greedy_maxcut(2, edges)

if __name__ == '__main__':
    unittest.main()
