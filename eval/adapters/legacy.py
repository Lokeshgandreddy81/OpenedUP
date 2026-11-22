"""eval/adapters/legacy.py

Adapter that runs the legacy PDF chapter extractor (from python/src/pdf_chapter_extractor.py)
on an actual PDF file and converts its output into SPEC v1.0.0 ExtractionResult using the
backward-compatible page mapping.
"""

from __future__ import annotations

from collections import defaultdict
import os
import sys
import time
from typing import Any, Dict, List, Optional

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))
import pdf_chapter_extractor
from chapter_schemas import (
    Boundary,
    ConfidenceThresholds,
    ExtractionResult,
    ExtractionTimings,
    Segment,
    SegmentType,
    Y_TOLERANCE,
)


def map_legacy_to_extraction_result(
    legacy_data: Dict[str, Any],
    elapsed_ms: float = 0.0,
) -> ExtractionResult:
    """Converts legacy extractor JSON dict into a valid SPEC v1.0.0 ExtractionResult."""
    total_pages = max(1, legacy_data.get("total_pages", 1))
    raw_chapters = legacy_data.get("chapters", [])
    doc_title = legacy_data.get("document_title") or "Untitled Document"
    total_words = max(0, legacy_data.get("total_words", 0))

    # Legacy pipeline has no status or confidence: score as if auto_accepted (Playbook & prompt rule)
    status = "auto_accepted"
    confidence = 0.95
    thresholds = ConfidenceThresholds(auto_accept=0.85, review=0.50)

    valid_types = {"front_matter", "part", "chapter", "back_matter", "other"}

    # Pre-sort raw chapters by clamped start_page then end_page
    sorted_raw = sorted(
        raw_chapters,
        key=lambda c: (
            max(1, min(total_pages, c.get("start_page", 1))),
            max(1, min(total_pages, c.get("end_page", 1))),
        ),
    )
    n_ch = len(sorted_raw)

    if n_ch == 0:
        # Fallback when legacy extractor detects zero chapters: single full-document segment
        segments = [
            Segment(
                id="legacy_seg_001",
                title=doc_title,
                segment_type="chapter",
                display_number="1",
                sort_order=1.0,
                parent_part_id=None,
                start_boundary=Boundary(page_index=0, y=0.0),
                end_boundary=Boundary(page_index=total_pages - 1, y=1.0),
                start_page=1,
                end_page=total_pages,
                word_count=total_words,
                confidence=1.0,
            )
        ]
    elif n_ch == 1:
        ch = sorted_raw[0]
        raw_type = ch.get("section_type", "chapter")
        seg_type: SegmentType = raw_type if raw_type in valid_types else "chapter"
        title = (ch.get("title") or ch.get("chapter_title") or doc_title).strip() or doc_title
        ch_num = ch.get("chapter_number")
        display_num = str(ch_num) if ch_num is not None else "1"
        segments = [
            Segment(
                id="legacy_seg_001",
                title=title,
                segment_type=seg_type,
                display_number=display_num,
                sort_order=1.0,
                parent_part_id=None,
                start_boundary=Boundary(page_index=0, y=0.0),
                end_boundary=Boundary(page_index=total_pages - 1, y=1.0),
                start_page=1,
                end_page=total_pages,
                word_count=ch.get("word_count", total_words),
                confidence=1.0,
            )
        ]
    else:
        # Multiple chapters: allocate n_ch - 1 contiguous internal boundaries
        bound_pages: List[int] = []
        for i in range(n_ch - 1):
            sp_next = max(1, min(total_pages, sorted_raw[i + 1].get("start_page", 1)))
            p_idx = max(0, min(total_pages - 1, sp_next - 1))
            bound_pages.append(p_idx)

        # Enforce page monotonicity: bound_pages[i] >= bound_pages[i-1]
        for i in range(1, len(bound_pages)):
            if bound_pages[i] < bound_pages[i - 1]:
                bound_pages[i] = bound_pages[i - 1]

        # For all boundaries falling on the same physical page, partition y uniformly
        page_to_indices = defaultdict(list)
        for idx, p in enumerate(bound_pages):
            page_to_indices[p].append(idx)

        bound_ys = [0.0] * (n_ch - 1)
        for p, idx_list in page_to_indices.items():
            c = len(idx_list)
            for j, idx in enumerate(idx_list):
                # Distribute evenly between 0.0 and 1.0 (e.g. 1 item -> 0.5; 2 items -> 0.3333, 0.6667)
                bound_ys[idx] = round((j + 1.0) / (c + 1.0), 4)

        segments = []
        for i, ch in enumerate(sorted_raw):
            raw_type = ch.get("section_type", "chapter")
            seg_type = raw_type if raw_type in valid_types else "chapter"
            title = (ch.get("title") or ch.get("chapter_title") or f"Chapter {i+1}").strip()
            if not title:
                title = f"Chapter {i+1}"

            ch_num = ch.get("chapter_number")
            display_num = str(ch_num) if ch_num is not None else None

            # Start boundary
            if i == 0:
                start_b = Boundary(page_index=0, y=0.0)
            else:
                start_b = Boundary(page_index=bound_pages[i - 1], y=bound_ys[i - 1])

            # End boundary
            if i == n_ch - 1:
                end_b = Boundary(page_index=total_pages - 1, y=1.0)
            else:
                end_b = Boundary(page_index=bound_pages[i], y=bound_ys[i])

            sp = start_b.page_index + 1
            raw_ep = max(sp, min(total_pages, ch.get("end_page", sp)))
            ep = min(max(sp, raw_ep), end_b.page_index + 1)

            seg = Segment(
                id=f"legacy_seg_{i+1:03d}",
                title=title,
                segment_type=seg_type,
                display_number=display_num,
                sort_order=float(i + 1),
                parent_part_id=None,
                start_boundary=start_b,
                end_boundary=end_b,
                start_page=sp,
                end_page=ep,
                word_count=ch.get("word_count", 0),
                confidence=1.0,
            )
            segments.append(seg)

    return ExtractionResult(
        schema_version="1.0.0",
        pipeline_version="legacy-v0.1.0",
        document_title=doc_title,
        total_pages=total_pages,
        total_words=total_words,
        status=status,
        confidence=confidence,
        thresholds=thresholds,
        signals_used=["regex_pattern"],
        timings=ExtractionTimings(total_ms=elapsed_ms),
        llm_usage=None,
        error=None,
        uncertain_boundaries=[],
        flags=[],
        segments=segments,
    )


def run_legacy_pipeline(pdf_path: str) -> ExtractionResult:
    """Executes the legacy pipeline on a PDF file and adapts its output to ExtractionResult.

    Fails loudly if the PDF does not exist or the extractor throws an error.
    Never falls back to gold or synthetic data.
    Records which parser produced the result (pymupdf or pypdf) in timings metadata.
    """
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"PDF file not found for legacy extractor: {pdf_path}")

    parser_used = "pymupdf"
    t0 = time.perf_counter()
    # Try PyMuPDF first, then pypdf fallback (mirroring backend pdf.service / Phase 0 commands)
    try:
        raw_result = pdf_chapter_extractor.parse_with_pymupdf(pdf_path)
    except Exception as e:
        try:
            parser_used = "pypdf"
            raw_result = pdf_chapter_extractor.parse_with_pypdf(pdf_path)
        except Exception as e2:
            raise RuntimeError(
                f"Legacy extractor failed to parse {pdf_path} (PyMuPDF: {e}, pypdf: {e2})"
            ) from e2

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    result = map_legacy_to_extraction_result(raw_result, elapsed_ms=elapsed_ms)
    # Record parser provenance in timings stages and flags
    if result.timings:
        result.timings.stages = {parser_used: elapsed_ms}
    result.flags = [f"legacy_parser:{parser_used}"]
    return result
