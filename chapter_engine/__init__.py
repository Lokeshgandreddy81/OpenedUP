"""
chapter_engine

Deterministic, single-pass PDF document model, layout evidence foundation,
header/footer detection, and physical-to-printed page mapping.
"""

import sys
import types
from pathlib import Path

# If fitz is unavailable or blocked in sys.modules, provide a lightweight package namespace
# for chapter_engine.signals so submodules (bookmarks, typography, page_shape, sequence)
# can be imported at runtime without executing dormant legacy signals/__init__.py.
if (sys.modules.get("fitz") is None or "fitz" not in sys.modules) and "chapter_engine.signals" not in sys.modules:
    try:
        __import__("fitz")
    except Exception:
        _signals_dir = str(Path(__file__).parent / "signals")
        _pkg = types.ModuleType("chapter_engine.signals")
        _pkg.__file__ = str(Path(_signals_dir) / "__init__.py")
        _pkg.__path__ = [_signals_dir]
        _pkg.__package__ = "chapter_engine.signals"
        sys.modules["chapter_engine.signals"] = _pkg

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
