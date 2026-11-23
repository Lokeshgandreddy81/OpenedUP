"""tools/label/toc_parser.py

Lightweight printed-TOC page parser for prefill proposals in the labeling helper.
Parses page images for lines matching common TOC patterns (title followed by dots and
page numbers). Used ONLY in dev-split labeling; never imported in test-split blind mode.

This module must NOT import pdf_chapter_extractor or the legacy adapter.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None


# Common TOC line pattern: "Title text ......... 42"
# Captures everything before the dot leader / spacer (at least 3 dots/spaces/dashes)
# followed by the trailing page number.
TOC_LINE_PATTERN = re.compile(
    r'^[\s]*(.+?)[\s.·\-_]{3,}(\d+)[\s]*$',
    re.MULTILINE,
)


def extract_text_from_page(doc, page_index: int) -> str:
    """Extracts plain text from a single PDF page using PyMuPDF."""
    if fitz is None:
        raise ImportError("PyMuPDF (fitz) required for TOC parsing.")
    page = doc[page_index]
    return page.get_text("text")


def identify_toc_pages(doc, max_pages: int = 10) -> List[int]:
    """Heuristically identifies which pages are likely printed TOC pages.

    Scans the first max_pages pages for pages that have multiple lines
    matching the TOC pattern and returns their indices.
    """
    toc_pages: List[int] = []
    total = min(len(doc), max_pages)
    for i in range(total):
        text = extract_text_from_page(doc, i)
        matches = TOC_LINE_PATTERN.findall(text)
        if len(matches) >= 3:  # At least 3 TOC-like lines to qualify
            toc_pages.append(i)
    return toc_pages


def parse_toc_lines(text: str) -> List[Tuple[str, int]]:
    """Parses a block of text for TOC entries, returning (title, page_number) tuples."""
    results: List[Tuple[str, int]] = []
    for match in TOC_LINE_PATTERN.finditer(text):
        title = match.group(1).strip().rstrip('.·- ')
        page_num = int(match.group(2))
        if title and page_num > 0:
            results.append((title, page_num))
    return results


def parse_toc_from_pdf(
    pdf_path: str,
    offset: int = 0,
    max_scan_pages: int = 10,
) -> List[Dict[str, Any]]:
    """Parses printed TOC from a PDF, returning proposals as segment dicts.

    Args:
        pdf_path: Path to the PDF file.
        offset: Page number offset (printed page 1 = physical page offset+1).
        max_scan_pages: Maximum number of initial pages to scan for TOC.

    Returns:
        List of dicts with keys: title, page_1based, page_0based, segment_type (heuristic).
    """
    if fitz is None:
        raise ImportError("PyMuPDF (fitz) required for TOC parsing.")

    doc = fitz.open(pdf_path)
    total_pages = len(doc)

    toc_pages = identify_toc_pages(doc, max_pages=max_scan_pages)
    all_entries: List[Tuple[str, int]] = []

    for page_idx in toc_pages:
        text = extract_text_from_page(doc, page_idx)
        entries = parse_toc_lines(text)
        all_entries.extend(entries)

    doc.close()

    # Deduplicate by page number, keeping first title
    seen_pages: set = set()
    proposals: List[Dict[str, Any]] = []
    for title, page_num in all_entries:
        adjusted_page = page_num + offset
        if adjusted_page < 1 or adjusted_page > total_pages:
            continue
        if adjusted_page in seen_pages:
            continue
        seen_pages.add(adjusted_page)

        page_0 = adjusted_page - 1
        # Simple heuristic type inference
        t_low = title.lower()
        if any(w in t_low for w in ["part ", "book "]):
            stype = "part"
        elif any(w in t_low for w in ["appendix", "bibliography", "references", "index", "glossary"]):
            stype = "back_matter"
        elif any(w in t_low for w in ["preface", "foreword", "contents", "acknowledgment", "prologue"]):
            stype = "front_matter"
        else:
            stype = "chapter"

        proposals.append({
            "title": title,
            "page_1based": adjusted_page,
            "page_0based": page_0,
            "segment_type": stype,
        })

    proposals.sort(key=lambda x: x["page_0based"])
    return proposals
