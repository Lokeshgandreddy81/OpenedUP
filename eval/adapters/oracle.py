"""eval/adapters/oracle.py

Oracle pipeline for self-testing: produces perfect predictions directly from GoldDocumentLabel.
"""

from __future__ import annotations

import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))
from chapter_schemas import (
    ConfidenceThresholds,
    ExtractionResult,
    ExtractionTimings,
    Segment,
)
from eval.schema import GoldDocumentLabel


def run_oracle_pipeline(gold_label: GoldDocumentLabel) -> ExtractionResult:
    """Returns an ExtractionResult derived directly from the gold label (100% accurate)."""
    total_words = sum(s.word_count for s in gold_label.segments)

    return ExtractionResult(
        schema_version="1.0.0",
        pipeline_version="oracle-v1.0.0",
        document_title="Oracle Ground Truth",
        total_pages=gold_label.page_count,
        total_words=total_words,
        status="auto_accepted",
        confidence=1.0,
        thresholds=ConfidenceThresholds(auto_accept=0.85, review=0.50),
        signals_used=["outline_bookmark", "typography_heading"],
        timings=ExtractionTimings(total_ms=10.0),
        llm_usage=None,
        error=None,
        uncertain_boundaries=[],
        flags=[],
        segments=list(gold_label.segments),
    )
