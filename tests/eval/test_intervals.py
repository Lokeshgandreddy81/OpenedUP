"""tests/eval/test_intervals.py

Unit tests for Wilson score intervals and bootstrap F1 estimation.
Verifies hand-computed formulas and determinism.
"""

import math
import unittest
from eval.metrics.intervals import bootstrap_f1_ci, wilson_score_interval


class TestIntervals(unittest.TestCase):

    def test_wilson_interval_hand_computed_arithmetic(self):
        """Hand-computed arithmetic for Wilson score interval:

        Formula:
          p_hat = k / n
          z = 1.959964
          center = (p_hat + z^2 / (2n)) / (1 + z^2 / n)
          spread = (z * sqrt(p_hat * (1 - p_hat) / n + z^2 / (4n^2))) / (1 + z^2 / n)

        Example: k = 50, n = 100 (p_hat = 0.50):
          z^2 = 3.841459
          denom = 1 + 3.841459 / 100 = 1.038415
          center = (0.50 + 3.841459 / 200) / 1.038415 = (0.50 + 0.019207) / 1.038415 = 0.519207 / 1.038415 = 0.500000
          inside_sqrt = (0.50 * 0.50 / 100) + (3.841459 / 40000) = 0.0025 + 0.000096 = 0.002596
          sqrt_val = 0.050951
          spread = (1.959964 * 0.050951) / 1.038415 = 0.099862 / 1.038415 = 0.096168
          lower = 0.500000 - 0.096168 = 0.403832
          upper = 0.500000 + 0.096168 = 0.596168
        """
        ci = wilson_score_interval(k=50, n=100)
        self.assertEqual(ci.n, 100)
        self.assertAlmostEqual(ci.value, 0.50, places=5)
        self.assertAlmostEqual(ci.lower, 0.403832, places=4)
        self.assertAlmostEqual(ci.upper, 0.596168, places=4)

    def test_wilson_interval_zero_errors_rule_of_three(self):
        """When k = 0 errors out of n = 100:

        Point estimate = 0.0
        Rule of three upper bound = 3 / n = 3 / 100 = 0.03
        """
        ci = wilson_score_interval(k=0, n=100)
        self.assertEqual(ci.value, 0.0)
        self.assertEqual(ci.lower, 0.0)
        self.assertLess(ci.upper, 0.04)  # Wilson upper bound for 0/100 is approx 0.036
        self.assertEqual(ci.rule_of_three_bound, 0.03)

    def test_bootstrap_f1_determinism(self):
        """Bootstrap F1 with fixed seed must be 100% deterministic across multiple runs."""
        doc_counts = [
            (5, 0, 0),   # doc 1: F1=1.0
            (3, 1, 1),   # doc 2: F1=0.75
            (8, 0, 1),   # doc 3: F1=0.94
            (4, 2, 0),   # doc 4: F1=0.80
        ]
        ci_run1 = bootstrap_f1_ci(doc_counts, n_resamples=500, seed=42)
        ci_run2 = bootstrap_f1_ci(doc_counts, n_resamples=500, seed=42)

        self.assertEqual(ci_run1.value, ci_run2.value)
        self.assertEqual(ci_run1.lower, ci_run2.lower)
        self.assertEqual(ci_run1.upper, ci_run2.upper)


if __name__ == "__main__":
    unittest.main()
