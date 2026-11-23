"""tools/synth/patterns.py

Catalog and configuration presets for all 22 synthetic document layout patterns.
Each pattern represents a specific real-world layout trap or structural challenge.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List


@dataclass(frozen=True)
class PatternSpec:
    name: str
    category: str
    description: str
    doc_type: str
    language: str
    script: str


ALL_PATTERNS: List[PatternSpec] = [
    PatternSpec(
        name="offset_page_numbers",
        category="pagination",
        description="Printed page numbers offset from physical pages (e.g. physical page 2 printed as '1')",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="roman_numeral_front_matter",
        category="pagination",
        description="Front matter uses lowercase Roman numerals (i, ii), body starts at 1",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="per_chapter_numbering",
        category="pagination",
        description="Pages numbered with chapter prefix (e.g. '1-1', '1-2', '2-1', '2-2')",
        doc_type="manual",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="running_headers",
        category="running_matter",
        description="Alternating headers: verso has book title, recto has current chapter title",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="two_column",
        category="typography",
        description="Body text formatted into two distinct vertical columns per page",
        doc_type="textbook",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="mid_page_chapter_start",
        category="layout",
        description="Chapters begin mid-page rather than at the top of a fresh leaf",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="sunken_chapter_opener",
        category="layout",
        description="Chapter heading positioned sunken down at y in [0.25, 0.40] with top whitespace",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="part_chapter_section",
        category="hierarchy",
        description="Three-tier structural hierarchy: Part > Chapter > Section",
        doc_type="textbook",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="part_divider_page",
        category="hierarchy",
        description="Standalone Part divider leaf containing only the Part title and blank space",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="restarting_chapter_numbers",
        category="hierarchy",
        description="Chapter numbering resets to Chapter 1 under each subsequent Part",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="unnumbered_chapters",
        category="headings",
        description="Chapters have named titles without 'Chapter' or numerical prefix",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="no_toc",
        category="navigation",
        description="Document contains clean chapter headings but completely lacks a printed TOC",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="no_bookmarks",
        category="navigation",
        description="PDF has clean visual chapter headings and printed TOC but empty PDF outline (bookmarks)",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="wrong_bookmarks",
        category="navigation",
        description="PDF outline / bookmarks point to incorrect physical pages (off by 1-2 pages)",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="toc_with_offset",
        category="navigation",
        description="Printed TOC page numbers match printed page numbers rather than physical 0-indexed pages",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="multilingual_headings",
        category="language",
        description="Chapter headings rendered in CJK (Simplified Chinese and Japanese) using built-in CID fonts",
        doc_type="book",
        language="zh",
        script="Han",
    ),
    PatternSpec(
        name="drop_caps",
        category="typography",
        description="First paragraph of each chapter begins with an oversized drop capital letter",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="opener_no_page_number",
        category="pagination",
        description="Chapter opening pages suppress the printed page number in header/footer",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="front_matter_mimic",
        category="structure",
        description="Front-matter sections (Preface, Foreword) styled identically to chapters",
        doc_type="book",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="list_of_figures",
        category="navigation",
        description="Front matter includes a 'List of Figures' with dot leaders mimicking a chapter TOC",
        doc_type="manual",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="no_structure",
        category="status",
        description="Non-book document (academic paper or slide deck) whose gold label is a single 'other' segment",
        doc_type="paper",
        language="en",
        script="Latin",
    ),
    PatternSpec(
        name="toc_folio_mismatch",
        category="navigation",
        description="Printed Table of Contents numbers disagree with printed page folios (adversarial stress)",
        doc_type="book",
        language="en",
        script="Latin",
    ),
]

PATTERN_MAP: Dict[str, PatternSpec] = {p.name: p for p in ALL_PATTERNS}
