"""
chapter_engine.signals

Candidate heading signals for chapter extraction.
All signals emit Candidate/Evidence records conforming to python/src/chapter_schemas.py.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

import fitz

from chapter_engine.doc_model import DocModel
from chapter_engine.headers_footers import HeaderFooterModel, HeaderFooterResult
from chapter_engine.page_map import PageMapModel, PageMapResult
from chapter_engine.signals.bookmarks import extract_bookmarks
from chapter_engine.signals.printed_toc import extract_printed_toc

try:
    from python.src.chapter_schemas import Candidate, Evidence
except ImportError:
    from chapter_schemas import Candidate, Evidence

__all__ = [
    "extract_bookmarks",
    "extract_printed_toc",
    "extract_all_signals",
]


def extract_all_signals(
    pdf_source: Union[str, Path, bytes, fitz.Document],
    doc_model: Optional[DocModel] = None,
    page_map: Optional[PageMapResult] = None,
    header_footer_result: Optional[HeaderFooterResult] = None,
) -> Dict[str, List[Candidate]]:
    """
    Unified signal extractor parsing a PDF in a single pass to emit candidates
    for all available signals (bookmarks, printed_toc).

    Guarantee:
    - If a file path or bytes buffer is passed, it is opened exactly once.
    - If doc_model and open document are provided, zero additional file opens occur.
    """
    bookmark_candidates: List[Candidate] = []
    toc_candidates: List[Candidate] = []

    if isinstance(pdf_source, fitz.Document):
        doc = pdf_source
        if doc_model is None:
            doc_model = DocModel._build_from_open_doc(doc, sha256="0" * 64)
        bookmark_candidates = extract_bookmarks(doc, total_pages=doc_model.total_pages)
    else:
        # File path or bytes
        # We perform a single fitz.open
        if isinstance(pdf_source, (str, Path)):
            doc = fitz.open(str(pdf_source))
        else:
            doc = fitz.open(stream=pdf_source, filetype="pdf")

        try:
            if doc_model is None:
                doc_model = DocModel._build_from_open_doc(doc, sha256="0" * 64)
            bookmark_candidates = extract_bookmarks(doc, total_pages=doc_model.total_pages)
        finally:
            doc.close()

    # Printed TOC operates entirely on DocModel and PageMapModel (0 open calls)
    if header_footer_result is None:
        header_footer_result = HeaderFooterModel.analyze(doc_model)

    if page_map is None:
        page_map = PageMapModel.build(doc_model, header_footer_result)

    toc_candidates = extract_printed_toc(doc_model, page_map)

    return {
        "bookmarks": bookmark_candidates,
        "printed_toc": toc_candidates,
    }
