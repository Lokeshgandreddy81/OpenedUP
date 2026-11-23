"""
chapter_engine.reconciliation

Phase 5 decision engine: verification-first cascade, monotonic DP TOC-to-page
alignment, SPEC v1.0.0 level resolution, consistency checks with windowed gap
search, configurable boundary confidence, and status gating.
"""

from chapter_engine.reconciliation.alignment import AlignedEntry, align_toc_to_pages
from chapter_engine.reconciliation.cascade import (
    CascadeOutput,
    VerificationMatch,
    load_reconciliation_config,
    run_verification_cascade,
    verify_candidate_at_target_page,
)
from chapter_engine.reconciliation.confidence import (
    BoundaryConfidenceResult,
    compute_boundary_confidence,
    compute_document_confidence,
)
from chapter_engine.reconciliation.consistency import (
    ConsistencyCheckResult,
    check_boundary_consistency,
    targeted_gap_search,
)
from chapter_engine.reconciliation.gating import (
    build_extraction_result,
    extract_chapters,
    reconcile_signals,
)
from chapter_engine.reconciliation.level_resolution import (
    LevelResolutionResult,
    ResolvedEntry,
    resolve_structural_levels,
)

__all__ = [
    "AlignedEntry",
    "align_toc_to_pages",
    "CascadeOutput",
    "VerificationMatch",
    "load_reconciliation_config",
    "run_verification_cascade",
    "verify_candidate_at_target_page",
    "BoundaryConfidenceResult",
    "compute_boundary_confidence",
    "compute_document_confidence",
    "ConsistencyCheckResult",
    "check_boundary_consistency",
    "targeted_gap_search",
    "build_extraction_result",
    "extract_chapters",
    "reconcile_signals",
    "LevelResolutionResult",
    "ResolvedEntry",
    "resolve_structural_levels",
]
