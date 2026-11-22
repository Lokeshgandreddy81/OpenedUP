"""eval/metrics/document_metrics.py

Document-level aggregate metrics, strata breakdowns, and Playbook measures.
Includes:
- document-exact rate
- silent-wrong rate
- auto-accept rate
- error-detection recall (counting needs_review and failed, NOT no_structure)
- no_structure-misroute rate
- micro/macro boundary F1 with bootstrap CI
- latency p50/p95 from measured wall time
- LLM calls and tokens per document
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from eval.metrics.boundary_metrics import DocumentBoundaryMetrics, evaluate_document_boundaries
from eval.metrics.calibration import CalibrationBucket, compute_calibration_table
from eval.metrics.intervals import ConfidenceInterval, bootstrap_f1_ci, wilson_score_interval
from eval.metrics.matching import (
    EvaluatedBoundary,
    compute_title_similarity,
    extract_evaluated_boundaries,
    match_boundaries,
)

import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))
from chapter_schemas import Boundary, ExtractionResult, Y_TOLERANCE
from eval.schema import GoldDocumentLabel


def compute_percentile(data: List[float], p: float) -> float:
    """Computes p-th percentile (0.0 <= p <= 1.0) of a list of floats using linear interpolation."""
    if not data:
        return 0.0
    sorted_d = sorted(data)
    n = len(sorted_d)
    if n == 1:
        return sorted_d[0]
    rank = p * (n - 1)
    low_idx = int(math.floor(rank))
    high_idx = int(math.ceil(rank))
    if low_idx == high_idx:
        return sorted_d[low_idx]
    weight = rank - low_idx
    return sorted_d[low_idx] * (1.0 - weight) + sorted_d[high_idx] * weight


@dataclass
class SingleDocEvaluation:
    """Evaluation result for one document against its gold label."""
    doc_id: str
    doc_type: str
    scanned: bool
    language: str
    script: str
    status: str
    confidence: float
    document_exact: bool
    metrics: DocumentBoundaryMetrics
    total_errors: int
    detected_errors: int
    latency_ms: Optional[float]
    llm_calls: int
    llm_tokens: int
    failure_reasons: List[str] = field(default_factory=list)

    @property
    def silent_wrong(self) -> bool:
        """True if document was auto_accepted but has at least one extraction error (not document-exact)."""
        return self.status == "auto_accepted" and not self.document_exact


@dataclass
class StratumMetrics:
    """Metrics aggregated over a subset of documents (a stratum or overall)."""
    name: str
    n_docs: int

    # Boundary metrics at t=0 (Primary)
    f1_t0_notitle: ConfidenceInterval
    f1_t0_title: ConfidenceInterval
    precision_t0_title: float
    recall_t0_title: float

    # Boundary metrics at t=1 (Reported)
    f1_t1_notitle: ConfidenceInterval
    f1_t1_title: ConfidenceInterval

    # Type accuracy over t=0 matched boundaries
    type_accuracy: float

    # Playbook rates with 95% Wilson intervals
    document_exact_rate: ConfidenceInterval
    auto_accept_rate: ConfidenceInterval
    silent_wrong_rate: ConfidenceInterval
    error_detection_recall: ConfidenceInterval
    no_structure_misroute_rate: ConfidenceInterval

    # Operational metrics
    latency_p50_ms: float
    latency_p95_ms: float
    avg_llm_calls: float
    avg_llm_tokens: float


@dataclass
class CorpusEvaluationSummary:
    """Full corpus evaluation summary report across all metrics and strata."""
    pipeline_name: str
    split: str
    total_docs: int
    overall: StratumMetrics
    by_doc_type: Dict[str, StratumMetrics]
    by_scanned: Dict[str, StratumMetrics]
    by_language: Dict[str, StratumMetrics]
    by_script: Dict[str, StratumMetrics]
    calibration_table: List[CalibrationBucket]
    failing_documents: List[Dict[str, Any]]


def evaluate_single_document(
    gold_label: GoldDocumentLabel,
    pred_result: ExtractionResult,
    wall_elapsed_ms: Optional[float] = None,
) -> SingleDocEvaluation:
    """Evaluates a single predicted ExtractionResult against its GoldDocumentLabel."""
    gold_bounds = extract_evaluated_boundaries(gold_label.segments, gold_label.page_count)
    pred_bounds = extract_evaluated_boundaries(pred_result.segments, pred_result.total_pages)

    # Boundary metrics across configurations
    metrics = evaluate_document_boundaries(gold_bounds, pred_bounds)

    # Document-exact: every gold boundary matched at t=0 with title match, 0 extra predicted boundaries, and type accuracy 1.0
    m_t0_title = match_boundaries(gold_bounds, pred_bounds, page_tolerance=0, require_title_match=True)
    has_exact_boundaries = (len(gold_bounds) == len(pred_bounds) == m_t0_title.tp)
    has_exact_types = (metrics.type_accuracy == 1.0)
    is_exact = has_exact_boundaries and has_exact_types and (pred_result.status != "failed")

    # Failure reasons
    reasons: List[str] = []
    if not is_exact:
        if m_t0_title.fn > 0:
            reasons.append(f"Missed {m_t0_title.fn} gold boundary(s)")
        if m_t0_title.fp > 0:
            reasons.append(f"Extra {m_t0_title.fp} predicted boundary(s)")
        # Check if boundary was placed on wrong page
        m_t0_notitle = match_boundaries(gold_bounds, pred_bounds, page_tolerance=0, require_title_match=False)
        if m_t0_notitle.tp > m_t0_title.tp:
            reasons.append("Title mismatch on page-matched boundary")
        if metrics.type_accuracy < 1.0 and m_t0_title.tp > 0:
            reasons.append(f"Segment type mismatch on matched boundary ({metrics.type_accuracy * 100:.1f}%)")
        if pred_result.status == "failed":
            reasons.append(f"Pipeline failed: {pred_result.error or 'unknown error'}")

    # Error-detection accounting
    total_errs = m_t0_title.fp + m_t0_title.fn
    detected_errs = 0

    if total_errs > 0:
        if pred_result.status in ("needs_review", "failed"):
            # Whole document flagged for review / failed -> all errors caught
            detected_errs = total_errs
        elif pred_result.status == "no_structure":
            # Rule 11 decision: do NOT count no_structure as error detection
            detected_errs = 0
        else:
            # Document auto_accepted: only wrong predicted boundaries explicitly flagged in uncertain_boundaries count
            uncertain_set = pred_result.uncertain_boundaries
            for fp_b in m_t0_title.unmatched_pred:
                # Check if fp_b matches any uncertain boundary
                for ub in uncertain_set:
                    if ub.page_index == fp_b.page_index and abs(ub.y - fp_b.y) <= Y_TOLERANCE:
                        detected_errs += 1
                        break

    # Latency: priority to measured wall time of the pipeline invocation
    latency = wall_elapsed_ms if wall_elapsed_ms is not None else (
        pred_result.timings.total_ms if pred_result.timings else None
    )

    llm_calls = 0
    llm_tokens = 0
    if pred_result.llm_usage:
        llm_tokens = (pred_result.llm_usage.prompt_tokens or 0) + (pred_result.llm_usage.completion_tokens or 0)
        llm_calls = 1

    return SingleDocEvaluation(
        doc_id=gold_label.pdf_sha256,
        doc_type=gold_label.doc_type,
        scanned=gold_label.scanned,
        language=gold_label.language,
        script=gold_label.script,
        status=pred_result.status,
        confidence=pred_result.confidence,
        document_exact=is_exact,
        metrics=metrics,
        total_errors=total_errs,
        detected_errors=detected_errs,
        latency_ms=latency,
        llm_calls=llm_calls,
        llm_tokens=llm_tokens,
        failure_reasons=reasons,
    )


def compute_stratum_metrics(name: str, docs: List[SingleDocEvaluation]) -> StratumMetrics:
    """Computes all Playbook metrics and confidence intervals for a given document subset."""
    n_docs = len(docs)
    if n_docs == 0:
        dummy_ci = ConfidenceInterval(0.0, 0.0, 1.0, 0)
        return StratumMetrics(
            name=name,
            n_docs=0,
            f1_t0_notitle=dummy_ci,
            f1_t0_title=dummy_ci,
            precision_t0_title=0.0,
            recall_t0_title=0.0,
            f1_t1_notitle=dummy_ci,
            f1_t1_title=dummy_ci,
            type_accuracy=0.0,
            document_exact_rate=dummy_ci,
            auto_accept_rate=dummy_ci,
            silent_wrong_rate=dummy_ci,
            error_detection_recall=dummy_ci,
            no_structure_misroute_rate=dummy_ci,
            latency_p50_ms=0.0,
            latency_p95_ms=0.0,
            avg_llm_calls=0.0,
            avg_llm_tokens=0.0,
        )

    # 1. Boundary counts and F1 bootstrap
    counts_t0_notitle = [(d.metrics.t0_no_title.tp, d.metrics.t0_no_title.fp, d.metrics.t0_no_title.fn) for d in docs]
    counts_t0_title = [(d.metrics.t0_with_title.tp, d.metrics.t0_with_title.fp, d.metrics.t0_with_title.fn) for d in docs]
    counts_t1_notitle = [(d.metrics.t1_no_title.tp, d.metrics.t1_no_title.fp, d.metrics.t1_no_title.fn) for d in docs]
    counts_t1_title = [(d.metrics.t1_with_title.tp, d.metrics.t1_with_title.fp, d.metrics.t1_with_title.fn) for d in docs]

    f1_t0_notitle = bootstrap_f1_ci(counts_t0_notitle, seed=42)
    f1_t0_title = bootstrap_f1_ci(counts_t0_title, seed=42)
    f1_t1_notitle = bootstrap_f1_ci(counts_t1_notitle, seed=42)
    f1_t1_title = bootstrap_f1_ci(counts_t1_title, seed=42)

    # Micro precision and recall for primary metric (t=0 with title)
    tp_sum = sum(c[0] for c in counts_t0_title)
    fp_sum = sum(c[1] for c in counts_t0_title)
    fn_sum = sum(c[2] for c in counts_t0_title)
    p_t0_title = tp_sum / (tp_sum + fp_sum) if (tp_sum + fp_sum) > 0 else 0.0
    r_t0_title = tp_sum / (tp_sum + fn_sum) if (tp_sum + fn_sum) > 0 else 0.0

    # Type accuracy over t=0 matched boundaries
    total_matched = sum(d.metrics.t0_no_title.tp for d in docs)
    if total_matched > 0:
        total_type_correct = sum(d.metrics.type_accuracy * d.metrics.t0_no_title.tp for d in docs)
        type_acc = total_type_correct / total_matched
    else:
        type_acc = 1.0 if all(d.metrics.n_gold_boundaries == 0 and d.metrics.n_pred_boundaries == 0 for d in docs) else 0.0

    # 2. Document-exact rate
    exact_count = sum(1 for d in docs if d.document_exact)
    exact_ci = wilson_score_interval(exact_count, n_docs)

    # 3. Auto-accept rate
    auto_accepted_docs = [d for d in docs if d.status == "auto_accepted"]
    auto_accept_ci = wilson_score_interval(len(auto_accepted_docs), n_docs)

    # 4. Silent-wrong rate: non-exact among auto_accepted
    n_auto = len(auto_accepted_docs)
    silent_wrong_count = sum(1 for d in auto_accepted_docs if not d.document_exact)
    silent_wrong_ci = wilson_score_interval(silent_wrong_count, n_auto)

    # 5. Error-detection recall: n=0 when zero boundary errors
    total_errs = sum(d.total_errors for d in docs)
    detected_errs = sum(d.detected_errors for d in docs)
    if total_errs == 0:
        error_det_ci = ConfidenceInterval(0.0, 0.0, 0.0, n=0, rule_of_three_bound=None)
    else:
        error_det_ci = wilson_score_interval(detected_errs, total_errs)

    # 5b. no_structure-misroute rate: no_structure docs with gold internal boundaries > 0 / total no_structure docs
    no_structure_docs = [d for d in docs if d.status == "no_structure"]
    n_no_struct = len(no_structure_docs)
    if n_no_struct == 0:
        no_struct_misroute_ci = ConfidenceInterval(0.0, 0.0, 0.0, n=0, rule_of_three_bound=None)
    else:
        misrouted_count = sum(1 for d in no_structure_docs if d.metrics.n_gold_boundaries > 0)
        no_struct_misroute_ci = wilson_score_interval(misrouted_count, n_no_struct)

    # 6. Latency percentiles computed via linear interpolation
    latencies = [d.latency_ms for d in docs if d.latency_ms is not None]
    if latencies:
        p50 = compute_percentile(latencies, 0.50)
        p95 = compute_percentile(latencies, 0.95)
    else:
        p50, p95 = 0.0, 0.0

    # 7. LLM usage averages
    avg_llm_calls = sum(d.llm_calls for d in docs) / n_docs
    avg_llm_tokens = sum(d.llm_tokens for d in docs) / n_docs

    return StratumMetrics(
        name=name,
        n_docs=n_docs,
        f1_t0_notitle=f1_t0_notitle,
        f1_t0_title=f1_t0_title,
        precision_t0_title=p_t0_title,
        recall_t0_title=r_t0_title,
        f1_t1_notitle=f1_t1_notitle,
        f1_t1_title=f1_t1_title,
        type_accuracy=type_acc,
        document_exact_rate=exact_ci,
        auto_accept_rate=auto_accept_ci,
        silent_wrong_rate=silent_wrong_ci,
        error_detection_recall=error_det_ci,
        no_structure_misroute_rate=no_struct_misroute_ci,
        latency_p50_ms=p50,
        latency_p95_ms=p95,
        avg_llm_calls=avg_llm_calls,
        avg_llm_tokens=avg_llm_tokens,
    )


def evaluate_corpus(
    pipeline_name: str,
    split: str,
    doc_evals: List[SingleDocEvaluation],
) -> CorpusEvaluationSummary:
    """Aggregates single-document evaluations across the full corpus and each stratum."""
    overall = compute_stratum_metrics("overall", doc_evals)

    # Strata grouping helper
    def group_by(key_fn):
        grouped: Dict[str, List[SingleDocEvaluation]] = {}
        for d in doc_evals:
            val = key_fn(d)
            grouped.setdefault(val, []).append(d)
        return {k: compute_stratum_metrics(k, docs) for k, docs in grouped.items()}

    by_doc_type = group_by(lambda d: d.doc_type)
    by_scanned = group_by(lambda d: "scanned" if d.scanned else "digital")
    by_language = group_by(lambda d: d.language)
    by_script = group_by(lambda d: d.script)

    # Calibration table across deciles
    conf_pairs = [(d.confidence, d.document_exact, d.metrics.t0_with_title.f1) for d in doc_evals]
    calibration_table = compute_calibration_table(conf_pairs)

    # Collect failing documents
    failing: List[Dict[str, Any]] = []
    for d in doc_evals:
        if not d.document_exact:
            failing.append({
                "doc_id": d.doc_id,
                "doc_type": d.doc_type,
                "status": d.status,
                "confidence": d.confidence,
                "reasons": d.failure_reasons,
            })

    return CorpusEvaluationSummary(
        pipeline_name=pipeline_name,
        split=split,
        total_docs=len(doc_evals),
        overall=overall,
        by_doc_type=by_doc_type,
        by_scanned=by_scanned,
        by_language=by_language,
        by_script=by_script,
        calibration_table=calibration_table,
        failing_documents=failing,
    )
