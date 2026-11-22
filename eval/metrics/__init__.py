"""eval/metrics package."""

from eval.metrics.boundary_metrics import BoundaryScore, DocumentBoundaryMetrics, evaluate_document_boundaries
from eval.metrics.calibration import CalibrationBucket, compute_calibration_table
from eval.metrics.document_metrics import (
    CorpusEvaluationSummary,
    SingleDocEvaluation,
    StratumMetrics,
    evaluate_corpus,
    evaluate_single_document,
)
from eval.metrics.intervals import ConfidenceInterval, bootstrap_f1_ci, wilson_score_interval
from eval.metrics.matching import (
    EvaluatedBoundary,
    MatchResult,
    compute_title_similarity,
    extract_evaluated_boundaries,
    is_document_edge,
    match_boundaries,
    normalize_title,
)

__all__ = [
    "BoundaryScore",
    "CalibrationBucket",
    "ConfidenceInterval",
    "CorpusEvaluationSummary",
    "DocumentBoundaryMetrics",
    "EvaluatedBoundary",
    "MatchResult",
    "SingleDocEvaluation",
    "StratumMetrics",
    "bootstrap_f1_ci",
    "compute_calibration_table",
    "compute_title_similarity",
    "evaluate_corpus",
    "evaluate_document_boundaries",
    "evaluate_single_document",
    "extract_evaluated_boundaries",
    "is_document_edge",
    "match_boundaries",
    "normalize_title",
    "wilson_score_interval",
]
