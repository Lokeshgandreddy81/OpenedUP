"""eval/metrics/boundary_metrics.py

Boundary Precision, Recall, F1 and Type Accuracy calculations.
Supports page tolerances t=0 and t=1, with and without title match requirements.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import List

from eval.metrics.matching import EvaluatedBoundary, MatchResult, match_boundaries


@dataclass
class BoundaryScore:
    """Precision, Recall, and F1 score for a boundary matching configuration."""
    precision: float
    recall: float
    f1: float
    tp: int
    fp: int
    fn: int


@dataclass
class DocumentBoundaryMetrics:
    """Consolidated boundary metrics for a single document across all standard Playbook configurations."""
    # Tolerance t=0 (Primary)
    t0_no_title: BoundaryScore
    t0_with_title: BoundaryScore

    # Tolerance t=1 (Reported)
    t1_no_title: BoundaryScore
    t1_with_title: BoundaryScore

    # Type accuracy over t=0 matched boundaries
    type_accuracy: float

    # Raw counts
    n_gold_boundaries: int
    n_pred_boundaries: int


def calculate_prf(tp: int, fp: int, fn: int) -> BoundaryScore:
    """Calculates Precision, Recall, and F1 with edge-case handling."""
    if tp + fp == 0 and tp + fn == 0:
        # Both gold and pred are empty (0 internal boundaries)
        return BoundaryScore(precision=1.0, recall=1.0, f1=1.0, tp=0, fp=0, fn=0)

    p = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    r = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = (2.0 * p * r) / (p + r) if (p + r) > 0 else 0.0

    return BoundaryScore(precision=p, recall=r, f1=f1, tp=tp, fp=fp, fn=fn)


def evaluate_document_boundaries(
    gold: List[EvaluatedBoundary],
    pred: List[EvaluatedBoundary],
) -> DocumentBoundaryMetrics:
    """Evaluates boundaries for a single document across t=0/t=1 with and without title match."""
    # 1. t=0 without title
    m_t0_notitle = match_boundaries(gold, pred, page_tolerance=0, require_title_match=False)
    s_t0_notitle = calculate_prf(m_t0_notitle.tp, m_t0_notitle.fp, m_t0_notitle.fn)

    # 2. t=0 with title match
    m_t0_title = match_boundaries(gold, pred, page_tolerance=0, require_title_match=True)
    s_t0_title = calculate_prf(m_t0_title.tp, m_t0_title.fp, m_t0_title.fn)

    # 3. t=1 without title
    m_t1_notitle = match_boundaries(gold, pred, page_tolerance=1, require_title_match=False)
    s_t1_notitle = calculate_prf(m_t1_notitle.tp, m_t1_notitle.fp, m_t1_notitle.fn)

    # 4. t=1 with title match
    m_t1_title = match_boundaries(gold, pred, page_tolerance=1, require_title_match=True)
    s_t1_title = calculate_prf(m_t1_title.tp, m_t1_title.fp, m_t1_title.fn)

    # Type accuracy over t=0 matched boundaries
    if m_t0_notitle.tp > 0:
        correct_types = sum(1 for is_match in m_t0_notitle.type_matches if is_match)
        type_acc = correct_types / m_t0_notitle.tp
    else:
        type_acc = 1.0 if len(gold) == 0 and len(pred) == 0 else 0.0

    return DocumentBoundaryMetrics(
        t0_no_title=s_t0_notitle,
        t0_with_title=s_t0_title,
        t1_no_title=s_t1_notitle,
        t1_with_title=s_t1_title,
        type_accuracy=type_acc,
        n_gold_boundaries=len(gold),
        n_pred_boundaries=len(pred),
    )
