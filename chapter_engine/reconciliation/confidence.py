"""
chapter_engine.reconciliation.confidence

Step 5 of Phase 5: Transparent, config-driven multi-signal boundary confidence
and document confidence with strict [0.0, 1.0] clamping and unverified ceiling.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Set

from pydantic import BaseModel

from chapter_engine.reconciliation.alignment import AlignedEntry
from chapter_engine.reconciliation.cascade import load_reconciliation_config
from chapter_engine.signals.page_shape import PageShapeModel


class BoundaryConfidenceResult(BaseModel):
    confidence: float
    agreeing_signals: int
    is_verified: bool
    applied_penalties: float


def clamp01(value: float) -> float:
    return max(0.0, min(1.0, round(float(value), 4)))


def compute_boundary_confidence(
    entry: AlignedEntry,
    agreeing_signal_count: int,
    page_shape: Optional[PageShapeModel] = None,
    in_clean_sequence: bool = False,
    boundary_flags: Optional[List[str]] = None,
    ocr_confidence: Optional[float] = None,
    config: Optional[Dict[str, Any]] = None,
) -> BoundaryConfidenceResult:
    """
    Computes boundary confidence C_b in [0.0, 1.0]:
    - Unverified boundaries (is_verified=False or matched_line_id is None) are
      capped at unverified_ceiling (default 0.40) and cannot trigger auto_accepted.
    - Combines base score, independent signal agreement, title similarity,
      heading strength, page shape opener score, and numbering sequence continuity,
      minus named check flag penalties.
    """
    cfg = (config or load_reconciliation_config()).get("confidence", {})
    base_single = float(cfg.get("base_single_signal", 0.55))
    unverified_base = float(cfg.get("unverified_base", 0.40))
    unverified_ceiling = float(cfg.get("unverified_ceiling", 0.40))
    w_agree = float(cfg.get("signal_agreement_boost", 0.14))
    w_head = float(cfg.get("verified_heading_boost", 0.15))
    w_sim = float(cfg.get("title_similarity_weight", 0.12))
    w_shape = float(cfg.get("page_shape_boost", 0.08))
    w_seq = float(cfg.get("sequence_continuity_boost", 0.06))
    flag_penalties: Dict[str, float] = cfg.get("flag_penalties", {})

    flags = boundary_flags or []
    total_penalty = sum(float(flag_penalties.get(fl, 0.10)) for fl in flags)

    verified = bool(entry.is_verified and entry.matched_line_id is not None)
    if not verified:
        raw = unverified_base - total_penalty
        conf = clamp01(min(unverified_ceiling, raw))
        if ocr_confidence is not None:
            conf = min(conf, clamp01(ocr_confidence))
        return BoundaryConfidenceResult(
            confidence=conf,
            agreeing_signals=max(1, agreeing_signal_count),
            is_verified=False,
            applied_penalties=round(total_penalty, 4),
        )

    extra_agree = max(0, agreeing_signal_count - 1)
    shape_score = 0.0
    if page_shape is not None and entry.target_page_index in page_shape.pages:
        shape_score = float(page_shape.pages[entry.target_page_index].opener_shape_score)

    raw = (
        base_single
        + w_agree * min(2, extra_agree)
        + w_head * max(0.0, min(1.0, entry.heading_strength))
        + w_sim * max(0.0, min(1.0, entry.title_similarity))
        + w_shape * max(0.0, min(1.0, shape_score))
        + (w_seq if in_clean_sequence else 0.0)
        - total_penalty
    )
    conf = clamp01(raw)
    if ocr_confidence is not None:
        conf = min(conf, clamp01(ocr_confidence))
    return BoundaryConfidenceResult(
        confidence=conf,
        agreeing_signals=max(1, agreeing_signal_count),
        is_verified=True,
        applied_penalties=round(total_penalty, 4),
    )


def compute_document_confidence(
    boundary_confidences: List[float],
    document_flags: List[str],
    config: Optional[Dict[str, Any]] = None,
) -> float:
    """
    Document confidence is min(boundary_confidences) minus per-flag penalty,
    strictly clamped to [0.0, 1.0].
    """
    cfg = (config or load_reconciliation_config()).get("confidence", {})
    per_flag = float(cfg.get("document_flag_penalty", 0.05))
    if not boundary_confidences:
        return 0.0
    raw = min(boundary_confidences) - per_flag * len(set(document_flags))
    return clamp01(raw)
