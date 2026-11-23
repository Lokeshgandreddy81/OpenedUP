"""
chapter_engine.headers_footers

Header and Footer model.
Clusters repeated typographic elements across pages to detect:
1. Running headers (top band) by page parity (verso/recto).
2. Folios (page numbers) in top or bottom margin bands.
3. Header text transitions across document sections.
4. Dynamic document margin bands (y_header_band, y_footer_band).

Invariants:
- Never drops header/footer lines; tags them on DocModel and emits them as Evidence.
- Segment heading lines (e.g. sunken chapter openers at y=0.06) must NEVER be classified as headers.
- Dynamically derives margin bands per document rather than using hardcoded cutoffs.
"""

from __future__ import annotations

import collections
import re
from typing import Any, Dict, List, Optional, Set, Tuple

from pydantic import BaseModel, Field

from chapter_engine.config import (
    MAX_HEADER_TOP_Y,
    MIN_FOOTER_BOTTOM_Y,
    MIN_HEADER_PAGE_RATIO,
    MIN_HEADER_REPEAT_COUNT,
    Y_TOLERANCE,
)
from chapter_engine.doc_model import DocModel, EngineLine, EnginePage
from python.src.chapter_schemas import Evidence

# Regex patterns for extracting folio strings
FOLIO_PATTERNS = [
    re.compile(r"^\s*(\d+)\s*$"),
    re.compile(r"^\s*([ivxlcdm]+|[IVXLCDM]+)\s*$"),
    re.compile(r"^\s*[-—\[(]?\s*(\d+|[ivxlcdm]+|[IVXLCDM]+)\s*[-—\])]?\s*$"),
    re.compile(r"^\s*(?:page|Page|PAGE)\s*(\d+|[ivxlcdm]+|[IVXLCDM]+)\s*$"),
    re.compile(r"^\s*(\d+)\s*\|\s*.*$"),
    re.compile(r"^.*\s*\|\s*(\d+)\s*$"),
]


def normalize_digits(text: str) -> str:
    """Replaces all digit sequences with '#' for structural pattern clustering."""
    return re.sub(r"\d+", "#", text.strip())


def extract_folio_value(text: str) -> Optional[str]:
    """Extracts a folio string (Arabic integer or Roman numeral) from text."""
    stripped = text.strip()
    for pat in FOLIO_PATTERNS:
        m = pat.match(stripped)
        if m:
            val = m.group(1).strip()
            # Require at least length 1
            if val.isdigit() or val.lower() in ("i", "v", "x", "l", "c", "d", "m") or len(val) > 1:
                return val
    return None


class HeaderTransition(BaseModel):
    """Recorded shift in running header text between adjacent pages."""
    from_text: str
    to_text: str
    page_index: int = Field(..., ge=0, description="0-based physical page index where change occurred")
    page_parity: int = Field(..., ge=0, le=1, description="0=even/verso, 1=odd/recto")


class HeaderFooterResult(BaseModel):
    """
    Structured outcome of the header and footer analysis.
    """
    header_band_y: float = Field(..., ge=0.0, le=1.0, description="Dynamically detected top header band cutoff")
    footer_band_y: float = Field(..., ge=0.0, le=1.0, description="Dynamically detected bottom footer band cutoff")
    header_count: int = Field(0, ge=0)
    footer_count: int = Field(0, ge=0)
    folios: Dict[int, str] = Field(default_factory=dict, description="page_index -> extracted folio string")
    header_transitions: List[HeaderTransition] = Field(default_factory=list)
    evidence_list: List[Evidence] = Field(default_factory=list)


class HeaderFooterModel:
    """
    Analyzes a DocModel to detect running headers, footers, folios, and header transitions.
    """

    @classmethod
    def analyze(cls, doc_model: DocModel) -> HeaderFooterResult:
        """
        Executes single-pass clustering and margin band detection over doc_model.
        Tags DocModel lines with is_header / is_footer in-place and returns HeaderFooterResult.
        """
        total_pages = doc_model.total_pages
        body_font_size = doc_model.body_font_size

        # 1. Identify Candidate Lines
        # Top candidates must reside in the top-most line band of their page and y1 <= MAX_HEADER_TOP_Y.
        # Bottom candidates must reside in the bottom-most line band of their page and y0 >= MIN_FOOTER_BOTTOM_Y.
        top_candidates: List[Tuple[int, EngineLine]] = []
        bottom_candidates: List[Tuple[int, EngineLine]] = []

        for page in doc_model.pages:
            p_idx = page.page_index
            if not page.lines:
                continue
            min_page_y0 = min(l.bbox.y0 for l in page.lines)
            max_page_y1 = max(l.bbox.y1 for l in page.lines)

            for line in page.lines:
                # Disqualify heading lines from ever being headers:
                # Segment headings have font_size significantly larger than body font size (> 1.25x)
                is_heading_scale = line.font_size >= (body_font_size * 1.25)

                # Running header candidate: top-most band on page, y1 <= MAX_HEADER_TOP_Y, not heading scale
                if (
                    line.bbox.y0 <= min_page_y0 + 0.02
                    and line.bbox.y1 <= MAX_HEADER_TOP_Y
                    and not is_heading_scale
                ):
                    top_candidates.append((p_idx, line))

                # Footer / bottom folio candidate: bottom-most band on page or y0 >= MIN_FOOTER_BOTTOM_Y
                if line.bbox.y0 >= MIN_FOOTER_BOTTOM_Y or line.bbox.y1 >= max_page_y1 - 0.02:
                    if line.bbox.y0 >= 0.75:  # lower quarter of page
                        bottom_candidates.append((p_idx, line))

        # 2. Cluster Top Lines by Page Parity & Vertical Band
        confirmed_header_line_ids: Set[str] = set()
        confirmed_folio_line_ids: Set[str] = set()
        page_folios: Dict[int, str] = {}
        evidence_list: List[Evidence] = []

        # Analyze top candidates
        # Group by parity (0 vs 1) and vertical band (within delta 0.015)
        cls._detect_top_headers_and_folios(
            top_candidates=top_candidates,
            total_pages=total_pages,
            body_font_size=body_font_size,
            confirmed_header_ids=confirmed_header_line_ids,
            confirmed_folio_ids=confirmed_folio_line_ids,
            page_folios=page_folios,
        )

        # 3. Analyze Bottom Candidates for Folios & Footers
        cls._detect_bottom_footers_and_folios(
            bottom_candidates=bottom_candidates,
            total_pages=total_pages,
            confirmed_folio_ids=confirmed_folio_line_ids,
            page_folios=page_folios,
        )

        # 4. Tag lines in doc_model and emit Evidence
        header_lines: List[EngineLine] = []
        footer_lines: List[EngineLine] = []

        for page in doc_model.pages:
            p_idx = page.page_index
            for line in page.lines:
                if line.line_id in confirmed_header_line_ids:
                    line.is_header = True
                    header_lines.append(line)
                    evidence_list.append(
                        Evidence(
                            signal="visual_layout",
                            raw_text=line.text,
                            page_index=p_idx,
                            y=line.bbox.y0,
                            font_size=line.font_size,
                            is_bold=line.is_bold,
                            confidence=0.95,
                            details={
                                "role": "running_header",
                                "band": "top",
                                "page_parity": p_idx % 2,
                                "normalized_pattern": normalize_digits(line.text),
                            },
                        )
                    )
                elif line.line_id in confirmed_folio_line_ids:
                    line.is_footer = True
                    footer_lines.append(line)
                    folio_val = page_folios.get(p_idx, line.text)
                    evidence_list.append(
                        Evidence(
                            signal="visual_layout",
                            raw_text=line.text,
                            page_index=p_idx,
                            y=line.bbox.y0,
                            font_size=line.font_size,
                            is_bold=line.is_bold,
                            confidence=0.98,
                            details={
                                "role": "folio",
                                "folio_value": folio_val,
                                "band": "top" if line.bbox.y0 < 0.5 else "bottom",
                                "page_parity": p_idx % 2,
                            },
                        )
                    )

        # 5. Detect Dynamic Bands
        if header_lines:
            max_header_y = max(l.bbox.y1 for l in header_lines)
            header_band_y = min(MAX_HEADER_TOP_Y, max_header_y + 0.01)
        else:
            header_band_y = 0.0

        if footer_lines:
            # Only consider bottom folios for footer band
            bottom_footer_lines = [l for l in footer_lines if l.bbox.y0 >= 0.5]
            if bottom_footer_lines:
                min_footer_y = min(l.bbox.y0 for l in bottom_footer_lines)
                footer_band_y = max(MIN_FOOTER_BOTTOM_Y, min_footer_y - 0.01)
            else:
                footer_band_y = 1.0
        else:
            footer_band_y = 1.0

        # 6. Detect Header Text Transitions
        transitions: List[HeaderTransition] = []
        cls._detect_header_transitions(
            header_lines=header_lines,
            transitions=transitions,
            evidence_list=evidence_list,
        )

        return HeaderFooterResult(
            header_band_y=round(header_band_y, 4),
            footer_band_y=round(footer_band_y, 4),
            header_count=len(header_lines),
            footer_count=len(footer_lines),
            folios=page_folios,
            header_transitions=transitions,
            evidence_list=evidence_list,
        )

    @classmethod
    def _detect_top_headers_and_folios(
        cls,
        top_candidates: List[Tuple[int, EngineLine]],
        total_pages: int,
        body_font_size: float,
        confirmed_header_ids: Set[str],
        confirmed_folio_ids: Set[str],
        page_folios: Dict[int, str],
    ) -> None:
        if not top_candidates:
            return

        # Check for top-corner folios first
        for p_idx, line in top_candidates:
            folio_val = extract_folio_value(line.text)
            if folio_val is not None:
                # Top corner folio check: line is short, at top corner or outer edge
                if len(line.text.strip()) <= 8 and (line.bbox.x1 <= 0.25 or line.bbox.x0 >= 0.75):
                    confirmed_folio_ids.add(line.line_id)
                    page_folios[p_idx] = folio_val

        # Remaining candidates for running headers
        remaining = [(p, l) for (p, l) in top_candidates if l.line_id not in confirmed_folio_ids]
        if not remaining:
            return

        # Group by parity: verso (p % 2 == 0) and recto (p % 2 == 1)
        for parity in (0, 1):
            parity_lines = [(p, l) for (p, l) in remaining if (p % 2) == parity]
            if len(parity_lines) < MIN_HEADER_REPEAT_COUNT and total_pages > 3:
                continue

            # Cluster by normalized text and vertical position
            norm_clusters: Dict[str, List[Tuple[int, EngineLine]]] = collections.defaultdict(list)
            for p, l in parity_lines:
                norm_t = normalize_digits(l.text)
                norm_clusters[norm_t].append((p, l))

            for norm_t, cluster in norm_clusters.items():
                distinct_pages = set(p for p, _ in cluster)
                # Repeating pattern across >= 2 pages in same parity
                if len(distinct_pages) >= MIN_HEADER_REPEAT_COUNT or (
                    total_pages <= 3 and len(distinct_pages) >= 2
                ):
                    for _, line in cluster:
                        confirmed_header_ids.add(line.line_id)

            # Also check for chapter-varying running headers:
            # If >= 25% of pages in this parity have a single line in a tight y-band (y0 <= 0.12)
            # with font_size <= body_font_size * 1.1, they are running headers
            unconfirmed = [(p, l) for (p, l) in parity_lines if l.line_id not in confirmed_header_ids]
            if unconfirmed and total_pages >= 4:
                # Group by rounded y0 (within 0.015)
                y_clusters: Dict[float, List[Tuple[int, EngineLine]]] = collections.defaultdict(list)
                for p, l in unconfirmed:
                    rounded_y = round(l.bbox.y0 / 0.015) * 0.015
                    y_clusters[rounded_y].append((p, l))

                for ry, y_cluster in y_clusters.items():
                    distinct_pages = set(p for p, _ in y_cluster)
                    parity_page_count = max(1, total_pages // 2)
                    if len(distinct_pages) >= 2 and (len(distinct_pages) / parity_page_count) >= 0.20:
                        for _, line in y_cluster:
                            # Heading preservation: verify font is not heading scale
                            if line.font_size <= (body_font_size * 1.15):
                                confirmed_header_ids.add(line.line_id)

    @classmethod
    def _detect_bottom_footers_and_folios(
        cls,
        bottom_candidates: List[Tuple[int, EngineLine]],
        total_pages: int,
        confirmed_folio_ids: Set[str],
        page_folios: Dict[int, str],
    ) -> None:
        if not bottom_candidates:
            return

        # Check for folio patterns in bottom lines
        for p_idx, line in bottom_candidates:
            folio_val = extract_folio_value(line.text)
            if folio_val is not None:
                confirmed_folio_ids.add(line.line_id)
                page_folios[p_idx] = folio_val
            elif normalize_digits(line.text) == "#":
                confirmed_folio_ids.add(line.line_id)
                page_folios[p_idx] = line.text.strip()

        # If a repeating bottom line exists (e.g. copyright notice or book title in footer)
        remaining = [(p, l) for (p, l) in bottom_candidates if l.line_id not in confirmed_folio_ids]
        norm_clusters: Dict[str, List[Tuple[int, EngineLine]]] = collections.defaultdict(list)
        for p, l in remaining:
            norm_clusters[normalize_digits(l.text)].append((p, l))

        for norm_t, cluster in norm_clusters.items():
            distinct_pages = set(p for p, _ in cluster)
            if len(distinct_pages) >= MIN_HEADER_REPEAT_COUNT:
                for _, line in cluster:
                    confirmed_folio_ids.add(line.line_id)

    @classmethod
    def _detect_header_transitions(
        cls,
        header_lines: List[EngineLine],
        transitions: List[HeaderTransition],
        evidence_list: List[Evidence],
    ) -> None:
        # Group confirmed headers by parity
        headers_by_parity: Dict[int, List[Tuple[int, EngineLine]]] = {0: [], 1: []}
        for line in header_lines:
            # Extract page index from line_id "p{page}_l{line}"
            parts = line.line_id.split("_")
            p_idx = int(parts[0][1:])
            parity = p_idx % 2
            headers_by_parity[parity].append((p_idx, line))

        for parity in (0, 1):
            lines = sorted(headers_by_parity[parity], key=lambda x: x[0])
            last_text: Optional[str] = None
            last_page: Optional[int] = None

            for p_idx, line in lines:
                curr_text = line.text.strip()
                if last_text is not None and curr_text != last_text:
                    # Recorded transition
                    transition = HeaderTransition(
                        from_text=last_text,
                        to_text=curr_text,
                        page_index=p_idx,
                        page_parity=parity,
                    )
                    transitions.append(transition)
                    evidence_list.append(
                        Evidence(
                            signal="visual_layout",
                            raw_text=f"Header shift: '{last_text}' -> '{curr_text}'",
                            page_index=p_idx,
                            y=line.bbox.y0,
                            font_size=line.font_size,
                            is_bold=line.is_bold,
                            confidence=0.85,
                            details={
                                "role": "header_transition",
                                "from_text": last_text,
                                "to_text": curr_text,
                                "page_parity": parity,
                            },
                        )
                    )
                last_text = curr_text
                last_page = p_idx
