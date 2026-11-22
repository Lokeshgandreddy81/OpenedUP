"""
chapter_engine

Deterministic, single-pass PDF document model, layout evidence foundation,
header/footer detection, and physical-to-printed page mapping.
"""

from chapter_engine.config import PARSER_VERSION, Y_TOLERANCE
from chapter_engine.doc_model import (
    DocModel,
    EngineLine,
    EnginePage,
    NormalizedBBox,
    PageQuality,
)
from chapter_engine.errors import (
    ChapterEngineError,
    CorruptPdfError,
    EmptyPdfError,
    EncryptedPdfError,
)
from chapter_engine.headers_footers import (
    HeaderFooterModel,
    HeaderFooterResult,
    HeaderTransition,
)
from chapter_engine.page_map import (
    PageMapModel,
    PageMapResult,
    PrintedPageEntry,
)
from chapter_engine.reconciliation import (
    extract_chapters,
    reconcile_signals,
)

__all__ = [
    "PARSER_VERSION",
    "Y_TOLERANCE",
    "DocModel",
    "EngineLine",
    "EnginePage",
    "NormalizedBBox",
    "PageQuality",
    "ChapterEngineError",
    "CorruptPdfError",
    "EmptyPdfError",
    "EncryptedPdfError",
    "HeaderFooterModel",
    "HeaderFooterResult",
    "HeaderTransition",
    "PageMapModel",
    "PageMapResult",
    "PrintedPageEntry",
    "extract_chapters",
    "reconcile_signals",
]
