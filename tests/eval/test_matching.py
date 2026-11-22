"""tests/eval/test_matching.py

Unit tests for boundary extraction, edge filtering, title similarity, and monotonic matching.
Includes hand-computed arithmetic in test comments.
"""

import unittest
from eval.metrics.matching import (
    EvaluatedBoundary,
    compute_title_similarity,
    extract_evaluated_boundaries,
    is_document_edge,
    match_boundaries,
    normalize_title,
)

import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))
from chapter_schemas import Boundary, Segment


class TestMatching(unittest.TestCase):

    def test_document_edge_exclusion(self):
        """SPEC §4.1: (0, 0.0) and (total_pages - 1, 1.0) are document edges."""
        total_pages = 50
        # True document edges
        self.assertTrue(is_document_edge(Boundary(page_index=0, y=0.0), total_pages))
        self.assertTrue(is_document_edge(Boundary(page_index=49, y=1.0), total_pages))
        self.assertTrue(is_document_edge(Boundary(page_index=0, y=0.00005), total_pages))  # within 1e-4

        # Internal boundaries (NOT document edges)
        self.assertFalse(is_document_edge(Boundary(page_index=0, y=0.45), total_pages))
        self.assertFalse(is_document_edge(Boundary(page_index=10, y=0.0), total_pages))
        self.assertFalse(is_document_edge(Boundary(page_index=49, y=0.8), total_pages))

    def test_title_normalization_and_similarity(self):
        """Title normalization strips chapter prefixes, numbers, punctuation, and casefolds."""
        t1 = "Chapter 1: The Core Framework"
        t2 = "the core framework"
        self.assertEqual(normalize_title(t1), "the core framework")
        self.assertEqual(normalize_title(t2), "the core framework")
        self.assertAlmostEqual(compute_title_similarity(t1, t2), 1.0)

        # Roman numerals prefix
        t3 = "Part II: Advanced Systems."
        self.assertEqual(normalize_title(t3), "advanced systems")

        # Minor typo similarity >= 0.85
        t4 = "Foundations of Neural Networks"
        t5 = "Foundation of Neural Network"
        sim = compute_title_similarity(t4, t5)
        self.assertGreaterEqual(sim, 0.85)

    def test_monotonic_one_to_one_matching_arithmetic(self):
        """Hand-computed arithmetic for monotonic alignment:

        Gold boundaries (3):
          g0: page 5, y 0.1, "Chapter 1"
          g1: page 10, y 0.2, "Chapter 2"
          g2: page 20, y 0.5, "Chapter 3"

        Pred boundaries (3):
          p0: page 5, y 0.1, "Chapter 1"  (exact match with g0)
          p1: page 11, y 0.2, "Chapter 2" (page diff = 1 with g1)
          p2: page 30, y 0.5, "Chapter 3" (page diff = 10 with g2, out of bounds)

        Expected at t=0 without title:
          Matches: (g0, p0) -> TP = 1
          Unmatched gold: g1, g2 -> FN = 2
          Unmatched pred: p1, p2 -> FP = 2
          Arithmetic:
            P = 1 / (1 + 2) = 1/3 = 0.333333
            R = 1 / (1 + 2) = 1/3 = 0.333333
            F1 = 2 * (1/3 * 1/3) / (2/3) = 1/3 = 0.333333

        Expected at t=1 without title:
          Matches: (g0, p0), (g1, p1) -> TP = 2
          Unmatched gold: g2 -> FN = 1
          Unmatched pred: p2 -> FP = 1
          Arithmetic:
            P = 2 / (2 + 1) = 2/3 = 0.666667
            R = 2 / (2 + 1) = 2/3 = 0.666667
            F1 = 2/3 = 0.666667
        """
        gold = [
            EvaluatedBoundary(page_index=5, y=0.1, segment_type="chapter", title="Chapter 1", segment_id="g0"),
            EvaluatedBoundary(page_index=10, y=0.2, segment_type="chapter", title="Chapter 2", segment_id="g1"),
            EvaluatedBoundary(page_index=20, y=0.5, segment_type="chapter", title="Chapter 3", segment_id="g2"),
        ]
        pred = [
            EvaluatedBoundary(page_index=5, y=0.1, segment_type="chapter", title="Chapter 1", segment_id="p0"),
            EvaluatedBoundary(page_index=11, y=0.2, segment_type="chapter", title="Chapter 2", segment_id="p1"),
            EvaluatedBoundary(page_index=30, y=0.5, segment_type="chapter", title="Chapter 3", segment_id="p2"),
        ]

        # Test t=0
        m_t0 = match_boundaries(gold, pred, page_tolerance=0, require_title_match=False)
        self.assertEqual(m_t0.tp, 1)
        self.assertEqual(m_t0.fn, 2)
        self.assertEqual(m_t0.fp, 2)
        self.assertEqual(len(m_t0.matched_pairs), 1)
        self.assertEqual(m_t0.matched_pairs[0][0].segment_id, "g0")
        self.assertEqual(m_t0.matched_pairs[0][1].segment_id, "p0")

        # Test t=1
        m_t1 = match_boundaries(gold, pred, page_tolerance=1, require_title_match=False)
        self.assertEqual(m_t1.tp, 2)
        self.assertEqual(m_t1.fn, 1)
        self.assertEqual(m_t1.fp, 1)
        matched_gold_ids = [pair[0].segment_id for pair in m_t1.matched_pairs]
        self.assertEqual(matched_gold_ids, ["g0", "g1"])


if __name__ == "__main__":
    unittest.main()
