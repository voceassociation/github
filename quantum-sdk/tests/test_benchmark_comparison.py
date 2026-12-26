import unittest
from voce_quantum.benchmark import compare

class ComparisonTests(unittest.TestCase):
    def test_weighted_and_bit_order(self):
        r = compare(3, [(0, 1, 2), (1, 2, 3)], {'010': 3, '001': 1})
        self.assertEqual(r['exact_optimum'], 5)
        self.assertEqual(r['best_cut_vertex_order'], '010')
        self.assertEqual(r['mean_score'], 4.25)
        self.assertEqual(r['random_expected_score'], 2.5)
        self.assertEqual(r['optimal_fraction'], .75)
        self.assertEqual(compare(3, [(0, 1, 2)], {'001': 1})['best_cut_vertex_order'], '100')
    def test_rejections(self):
        for edges, counts in [([(0,1,-1)], {'01':1}), ([(0,1,1),(1,0,1)], {'01':1}),
                               ([(0,1,1)], {'02':1}), ([(0,1,1)], {'01':True})]:
            with self.subTest(edges=edges,counts=counts), self.assertRaises(ValueError):
                compare(2,edges,counts)
        with self.assertRaises(ValueError):
            compare(17, [], {'0'*17: 1})
    def test_empty_and_zero(self):
        self.assertEqual(compare(2, [], {'00':2})['optimal_fraction'], 1)

if __name__ == '__main__':
    unittest.main()
