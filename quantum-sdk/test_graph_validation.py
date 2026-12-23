# Copyright 2026 VOCE Association
# SPDX-License-Identifier: Apache-2.0
import unittest
from graph_validation import validate, validate_angles


class GraphValidationTests(unittest.TestCase):
    def test_valid_limits(self):
        self.assertEqual(validate(2, [[1, 0]]), [(0, 1)])
        complete = [(a, b) for a in range(8) for b in range(a + 1, 8)]
        self.assertEqual(len(validate(8, complete)), 28)

    def test_invalid_vertex_counts(self):
        for n in (True, None, 1, 9, 2.0, "2"):
            with self.subTest(n=n), self.assertRaises(ValueError):
                validate(n, [(0, 1)])

    def test_invalid_edge_shapes_and_limits(self):
        for edges in ([], None, "01", iter([(0, 1)]), [(0, 1)] * 29,
                      [[0]], [[0, 1, 2]], [(0, 0)], [(0, 2)],
                      [(0, True)], [(0, 1.0)], [(0, 1), (1, 0)]):
            with self.subTest(edges=edges), self.assertRaises(ValueError):
                validate(2, edges)

    def test_angles(self):
        validate_angles(0, -0.7)
        for gamma, beta in ((float("nan"), 0), (0, float("inf")),
                            (True, 0), ("0", 0), (10 ** 400, 0),
                            (0, 1e308)):
            with self.subTest(gamma=gamma, beta=beta), self.assertRaises(ValueError):
                validate_angles(gamma, beta)
