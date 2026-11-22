"""tests/eval/test_metrics.py

Unit tests for Precision, Recall, F1, document-exact, silent-wrong rate,
error-detection recall, no_structure-misroute rate, and latency percentiles.
Every metric is tested against hand-computed arithmetic with the formulas documented in comments.
"""

import unittest
from eval.metrics.boundary_metrics import calculate_prf, evaluate_document_boundaries, DocumentBoundaryMetrics
from eval.metrics.document_metrics import compute_percentile, compute_stratum_metrics, SingleDocEvaluation
from eval.metrics.matching import EvaluatedBoundary


class TestMetrics(unittest.TestCase):

    def test_prf_hand_computed_arithmetic(self):
        """Hand-computed arithmetic verification for calculate_prf:

        Given:
          TP = 2
          FP = 2
          FN = 1

        Formulas:
          Precision = TP / (TP + FP) = 2 / (2 + 2) = 2 / 4 = 0.50
          Recall    = TP / (TP + FN) = 2 / (2 + 1) = 2 / 3 = 0.666667
          F1        = 2 * (P * R) / (P + R)
                    = 2 * (0.50 * 0.666667) / (0.50 + 0.666667)
                    = 0.666667 / 1.166667
                    = 4 / 7
                    = 0.571429
        """
        score = calculate_prf(tp=2, fp=2, fn=1)
        self.assertAlmostEqual(score.precision, 0.50, places=5)
        self.assertAlmostEqual(score.recall, 2.0 / 3.0, places=5)
        self.assertAlmostEqual(score.f1, 4.0 / 7.0, places=5)

    def test_prf_empty_edge_cases(self):
        """0 gold and 0 pred boundaries (e.g. single-chapter short document) should score 1.0."""
        score_both_empty = calculate_prf(tp=0, fp=0, fn=0)
        self.assertEqual(score_both_empty.precision, 1.0)
        self.assertEqual(score_both_empty.recall, 1.0)
        self.assertEqual(score_both_empty.f1, 1.0)

        # 0 gold, 3 extra pred boundaries: P = 0 / 3 = 0.0, R = 0.0, F1 = 0.0
        score_hallucinated = calculate_prf(tp=0, fp=3, fn=0)
        self.assertEqual(score_hallucinated.precision, 0.0)
        self.assertEqual(score_hallucinated.recall, 0.0)
        self.assertEqual(score_hallucinated.f1, 0.0)

    def test_silent_wrong_and_auto_accept_rate_arithmetic(self):
        """Hand-computed arithmetic for auto_accept_rate and silent_wrong_rate:

        Given 4 documents in a test corpus:
          Doc 1: status="auto_accepted", document_exact=True
          Doc 2: status="auto_accepted", document_exact=False  (silent wrong!)
          Doc 3: status="auto_accepted", document_exact=False  (silent wrong!)
          Doc 4: status="needs_review",  document_exact=False  (flagged, not silent)

        Arithmetic:
          Total documents n = 4
          Auto-accepted documents n_auto = 3
          Auto-accept rate = n_auto / n = 3 / 4 = 0.75 (75.0%)

          Silent-wrong documents (auto_accepted and NOT exact) = 2
          Silent-wrong rate = silent_wrong_count / n_auto = 2 / 3 = 0.666667 (66.67%)
        """
        dummy_metrics = evaluate_document_boundaries([], [])

        docs = [
            SingleDocEvaluation(
                doc_id="doc_1", doc_type="book", scanned=False, language="en", script="Latin",
                status="auto_accepted", confidence=0.95, document_exact=True,
                metrics=dummy_metrics, total_errors=0, detected_errors=0,
                latency_ms=100.0, llm_calls=0, llm_tokens=0,
            ),
            SingleDocEvaluation(
                doc_id="doc_2", doc_type="book", scanned=False, language="en", script="Latin",
                status="auto_accepted", confidence=0.90, document_exact=False,
                metrics=dummy_metrics, total_errors=1, detected_errors=0,
                latency_ms=120.0, llm_calls=0, llm_tokens=0,
            ),
            SingleDocEvaluation(
                doc_id="doc_3", doc_type="book", scanned=False, language="en", script="Latin",
                status="auto_accepted", confidence=0.88, document_exact=False,
                metrics=dummy_metrics, total_errors=2, detected_errors=0,
                latency_ms=110.0, llm_calls=0, llm_tokens=0,
            ),
            SingleDocEvaluation(
                doc_id="doc_4", doc_type="book", scanned=False, language="en", script="Latin",
                status="needs_review", confidence=0.60, document_exact=False,
                metrics=dummy_metrics, total_errors=3, detected_errors=3,
                latency_ms=150.0, llm_calls=1, llm_tokens=500,
            ),
        ]

        stratum = compute_stratum_metrics("TestStratum", docs)

        # Check auto_accept_rate point estimate
        self.assertAlmostEqual(stratum.auto_accept_rate.value, 3.0 / 4.0, places=5)
        self.assertEqual(stratum.auto_accept_rate.n, 4)

        # Check silent_wrong_rate point estimate
        self.assertAlmostEqual(stratum.silent_wrong_rate.value, 2.0 / 3.0, places=5)
        self.assertEqual(stratum.silent_wrong_rate.n, 3)

    def test_error_detection_recall_arithmetic(self):
        """Hand-computed arithmetic for error_detection_recall:

        Given 3 documents:
          Doc A: 0 errors
          Doc B: status="auto_accepted", total_errors=2, detected_errors=1
                 (1 FP matched an uncertain_boundary, 1 was unflagged)
          Doc C: status="needs_review", total_errors=3, detected_errors=3
                 (All 3 errors detected because the document was routed to human review)

        Arithmetic:
          Total errors in corpus = 0 + 2 + 3 = 5
          Total detected errors  = 0 + 1 + 3 = 4
          Error-detection recall = 4 / 5 = 0.80 (80.0%)
        """
        dummy_metrics = evaluate_document_boundaries([], [])

        docs = [
            SingleDocEvaluation(
                doc_id="doc_a", doc_type="book", scanned=False, language="en", script="Latin",
                status="auto_accepted", confidence=0.98, document_exact=True,
                metrics=dummy_metrics, total_errors=0, detected_errors=0,
                latency_ms=100.0, llm_calls=0, llm_tokens=0,
            ),
            SingleDocEvaluation(
                doc_id="doc_b", doc_type="book", scanned=False, language="en", script="Latin",
                status="auto_accepted", confidence=0.86, document_exact=False,
                metrics=dummy_metrics, total_errors=2, detected_errors=1,
                latency_ms=120.0, llm_calls=0, llm_tokens=0,
            ),
            SingleDocEvaluation(
                doc_id="doc_c", doc_type="book", scanned=False, language="en", script="Latin",
                status="needs_review", confidence=0.55, document_exact=False,
                metrics=dummy_metrics, total_errors=3, detected_errors=3,
                latency_ms=140.0, llm_calls=0, llm_tokens=0,
            ),
        ]

        stratum = compute_stratum_metrics("TestRecall", docs)
        self.assertAlmostEqual(stratum.error_detection_recall.value, 4.0 / 5.0, places=5)
        self.assertEqual(stratum.error_detection_recall.n, 5)

    def test_error_detection_recall_zero_errors_reports_na(self):
        """When total boundary errors = 0, error-detection recall must be n/a (n=0), not 100%.

        Given 2 documents with 0 total errors each:
          Doc X: auto_accepted, exact, 0 errors
          Doc Y: auto_accepted, exact, 0 errors

        Arithmetic:
          Total errors = 0 + 0 = 0
          n = 0 → rate is undefined (n/a)
        """
        dummy_metrics = evaluate_document_boundaries([], [])

        docs = [
            SingleDocEvaluation(
                doc_id="doc_x", doc_type="book", scanned=False, language="en", script="Latin",
                status="auto_accepted", confidence=0.99, document_exact=True,
                metrics=dummy_metrics, total_errors=0, detected_errors=0,
                latency_ms=50.0, llm_calls=0, llm_tokens=0,
            ),
            SingleDocEvaluation(
                doc_id="doc_y", doc_type="book", scanned=False, language="en", script="Latin",
                status="auto_accepted", confidence=0.97, document_exact=True,
                metrics=dummy_metrics, total_errors=0, detected_errors=0,
                latency_ms=60.0, llm_calls=0, llm_tokens=0,
            ),
        ]

        stratum = compute_stratum_metrics("TestRecallZero", docs)
        # n=0 means undefined / n/a — NOT 100%
        self.assertEqual(stratum.error_detection_recall.n, 0)
        self.assertEqual(stratum.error_detection_recall.value, 0.0)  # sentinel; display as n/a

    def test_error_detection_recall_no_structure_not_counted(self):
        """no_structure documents with errors must NOT count as error detection.

        Given:
          Doc P: status="no_structure", total_errors=4, detected_errors=0
          Doc Q: status="needs_review", total_errors=2, detected_errors=2
          Doc R: status="failed", total_errors=1, detected_errors=1

        Arithmetic:
          Total errors = 4 + 2 + 1 = 7
          Detected = 0 + 2 + 1 = 3  (no_structure contributes 0 detected)
          Recall = 3 / 7 = 0.428571
        """
        dummy_metrics = evaluate_document_boundaries([], [])

        docs = [
            SingleDocEvaluation(
                doc_id="doc_p", doc_type="book", scanned=False, language="en", script="Latin",
                status="no_structure", confidence=0.40, document_exact=False,
                metrics=dummy_metrics, total_errors=4, detected_errors=0,
                latency_ms=80.0, llm_calls=0, llm_tokens=0,
            ),
            SingleDocEvaluation(
                doc_id="doc_q", doc_type="book", scanned=False, language="en", script="Latin",
                status="needs_review", confidence=0.55, document_exact=False,
                metrics=dummy_metrics, total_errors=2, detected_errors=2,
                latency_ms=90.0, llm_calls=0, llm_tokens=0,
            ),
            SingleDocEvaluation(
                doc_id="doc_r", doc_type="book", scanned=False, language="en", script="Latin",
                status="failed", confidence=0.30, document_exact=False,
                metrics=dummy_metrics, total_errors=1, detected_errors=1,
                latency_ms=70.0, llm_calls=0, llm_tokens=0,
            ),
        ]

        stratum = compute_stratum_metrics("TestNoStructNotCounted", docs)
        self.assertAlmostEqual(stratum.error_detection_recall.value, 3.0 / 7.0, places=5)
        self.assertEqual(stratum.error_detection_recall.n, 7)

    def test_no_structure_misroute_rate_hand_computed(self):
        """Hand-computed no_structure-misroute rate.

        Given 2 no_structure documents:
          Doc M: no_structure, gold has 3 internal boundaries (misrouted!)
          Doc N: no_structure, gold has 0 internal boundaries (correct)

        Arithmetic:
          Misrouted = 1 (Doc M)
          Total no_structure = 2
          Rate = 1 / 2 = 0.50 (50%)
        """
        # Create a dummy metric with n_gold_boundaries > 0 for the misrouted doc
        dummy_no_bounds = evaluate_document_boundaries([], [])
        # For the misrouted doc, we need metrics with n_gold_boundaries > 0
        misrouted_metrics = DocumentBoundaryMetrics(
            t0_no_title=calculate_prf(0, 0, 3),
            t0_with_title=calculate_prf(0, 0, 3),
            t1_no_title=calculate_prf(0, 0, 3),
            t1_with_title=calculate_prf(0, 0, 3),
            type_accuracy=0.0,
            n_gold_boundaries=3,
            n_pred_boundaries=0,
        )

        docs = [
            SingleDocEvaluation(
                doc_id="doc_m", doc_type="book", scanned=False, language="en", script="Latin",
                status="no_structure", confidence=0.40, document_exact=False,
                metrics=misrouted_metrics, total_errors=3, detected_errors=0,
                latency_ms=80.0, llm_calls=0, llm_tokens=0,
            ),
            SingleDocEvaluation(
                doc_id="doc_n", doc_type="other", scanned=False, language="en", script="Latin",
                status="no_structure", confidence=0.30, document_exact=True,
                metrics=dummy_no_bounds, total_errors=0, detected_errors=0,
                latency_ms=40.0, llm_calls=0, llm_tokens=0,
            ),
        ]

        stratum = compute_stratum_metrics("TestMisroute", docs)
        self.assertAlmostEqual(stratum.no_structure_misroute_rate.value, 0.50, places=5)
        self.assertEqual(stratum.no_structure_misroute_rate.n, 2)

    def test_no_structure_misroute_rate_zero_no_structure_docs(self):
        """When n=0 no_structure documents, misroute rate is n/a (n=0)."""
        dummy_metrics = evaluate_document_boundaries([], [])

        docs = [
            SingleDocEvaluation(
                doc_id="doc_aa", doc_type="book", scanned=False, language="en", script="Latin",
                status="auto_accepted", confidence=0.95, document_exact=True,
                metrics=dummy_metrics, total_errors=0, detected_errors=0,
                latency_ms=50.0, llm_calls=0, llm_tokens=0,
            ),
        ]

        stratum = compute_stratum_metrics("TestMisrouteZero", docs)
        self.assertEqual(stratum.no_structure_misroute_rate.n, 0)

    def test_compute_percentile_five_synthetic_timings(self):
        """5 synthetic timings proving p50 differs from p95.

        Data (sorted): [10.0, 25.0, 50.0, 75.0, 200.0]
        n = 5

        p50: rank = 0.50 * (5-1) = 2.0 → index 2 → value = 50.0
        p95: rank = 0.95 * (5-1) = 3.8
              low_idx = 3, high_idx = 4
              weight = 3.8 - 3 = 0.8
              value = 75.0 * (1 - 0.8) + 200.0 * 0.8 = 15.0 + 160.0 = 175.0

        p50 = 50.0 ≠ 175.0 = p95 (proves they differ)
        """
        data = [10.0, 25.0, 50.0, 75.0, 200.0]
        p50 = compute_percentile(data, 0.50)
        p95 = compute_percentile(data, 0.95)

        self.assertAlmostEqual(p50, 50.0, places=4)
        self.assertAlmostEqual(p95, 175.0, places=4)
        self.assertNotAlmostEqual(p50, p95, places=1, msg="p50 must differ from p95")


if __name__ == "__main__":
    unittest.main()
