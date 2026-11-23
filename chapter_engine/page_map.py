"""
chapter_engine.page_map

Physical-to-printed page mapping model.
Maps physical 0-based PDF page indices to author-intended printed page numbers.

Invariants:
- Uses PDF page labels when present and consistent.
- Falls back to detected folios from HeaderFooterModel.
- Interpolates across unnumbered leaves (e.g. chapter openers, blank pages)
  only when flanked by consistent linear boundaries.
- Never hallucinates page numbers for documents lacking folios entirely (consistency_score = 0.0).
"""

from __future__ import annotations

import collections
from typing import Dict, List, Optional, Tuple

from pydantic import BaseModel, Field

from chapter_engine.doc_model import DocModel
from chapter_engine.headers_footers import HeaderFooterResult

ROMAN_MAP = {"i": 1, "v": 5, "x": 10, "l": 50, "c": 100, "d": 500, "m": 1000}


def roman_to_int(s: str) -> Optional[int]:
    """Converts a Roman numeral string to an integer, or None if invalid."""
    s_clean = s.lower().strip()
    if not s_clean or not all(c in ROMAN_MAP for c in s_clean):
        return None
    res = 0
    prev = 0
    for c in reversed(s_clean):
        val = ROMAN_MAP[c]
        if val < prev:
            res -= val
        else:
            res += val
        prev = val
    return res if res > 0 else None


def int_to_roman(n: int) -> str:
    """Converts a positive integer to a lowercase Roman numeral string."""
    if n <= 0:
        return str(n)
    val = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1]
    syb = ["m", "cm", "d", "cd", "c", "xc", "l", "xl", "x", "ix", "v", "iv", "i"]
    roman_num = ""
    i = 0
    while n > 0:
        for _ in range(n // val[i]):
            roman_num += syb[i]
            n -= val[i]
        i += 1
    return roman_num


class PrintedPageEntry(BaseModel):
    """
    Physical-to-printed mapping entry for a single physical page.
    """
    page_index: int = Field(..., ge=0, description="0-based physical page index")
    printed_label: Optional[str] = Field(None, description="Printed page string (e.g. 'iv', '42')")
    numeric_value: Optional[int] = Field(None, description="Numeric integer value for monotonic arithmetic")
    style: str = Field("none", description="'arabic', 'roman', or 'none'")
    source: str = Field(..., description="'pdf_label', 'detected_folio', 'interpolated', or 'none'")
    is_interpolated: bool = False


class PageMapResult(BaseModel):
    """
    Complete document page map with consistency scoring and metadata.
    """
    total_pages: int = Field(..., ge=1)
    mapping: Dict[int, PrintedPageEntry] = Field(..., description="page_index -> PrintedPageEntry")
    consistency_score: float = Field(..., ge=0.0, le=1.0, description="Confidence in page sequence monotonicity")
    has_roman_front_matter: bool = False
    detected_arabic_offset: Optional[int] = Field(
        None, description="Physical page index minus printed Arabic page number (if constant)"
    )


class PageMapModel:
    """
    Constructs a deterministic physical-to-printed page map.
    """

    @classmethod
    def build(
        cls,
        doc_model: DocModel,
        header_footer_result: HeaderFooterResult,
    ) -> PageMapResult:
        total_pages = doc_model.total_pages

        # 1. Try PDF page labels first
        pdf_labels = [p.page_label for p in doc_model.pages]
        non_empty_labels = [(i, l) for i, l in enumerate(pdf_labels) if l]

        if len(non_empty_labels) >= max(2, total_pages // 2):
            result = cls._build_from_pdf_labels(doc_model, pdf_labels)
            if result.consistency_score >= 0.80:
                return result

        # 2. Fall back to detected folios from header_footer_result
        return cls._build_from_folios(doc_model, header_footer_result.folios)

    @classmethod
    def _parse_label_token(cls, token: Optional[str]) -> Tuple[Optional[int], str]:
        """Parses a string into (numeric_value, style)."""
        if not token:
            return None, "none"
        s = token.strip()
        if s.isdigit():
            return int(s), "arabic"
        r_val = roman_to_int(s)
        if r_val is not None:
            return r_val, "roman"
        return None, "none"

    @classmethod
    def _build_from_pdf_labels(
        cls,
        doc_model: DocModel,
        pdf_labels: List[Optional[str]],
    ) -> PageMapResult:
        total_pages = doc_model.total_pages
        entries: Dict[int, PrintedPageEntry] = {}
        has_roman = False
        arabic_offsets: List[int] = []

        # First pass: parse existing labels
        for p_idx in range(total_pages):
            raw_l = pdf_labels[p_idx]
            num_val, style = cls._parse_label_token(raw_l)
            if style == "roman":
                has_roman = True
            elif style == "arabic" and num_val is not None:
                arabic_offsets.append(p_idx - num_val)

            entries[p_idx] = PrintedPageEntry(
                page_index=p_idx,
                printed_label=raw_l if raw_l else None,
                numeric_value=num_val,
                style=style,
                source="pdf_label" if raw_l else "none",
                is_interpolated=False,
            )

        # Interpolate missing labels within monotonic runs
        cls._interpolate_missing(entries, total_pages)

        # Compute consistency score
        score, detected_offset = cls._score_consistency(entries, total_pages)

        return PageMapResult(
            total_pages=total_pages,
            mapping=entries,
            consistency_score=score,
            has_roman_front_matter=has_roman,
            detected_arabic_offset=detected_offset,
        )

    @classmethod
    def _build_from_folios(
        cls,
        doc_model: DocModel,
        folios: Dict[int, str],
    ) -> PageMapResult:
        total_pages = doc_model.total_pages
        entries: Dict[int, PrintedPageEntry] = {}

        if not folios:
            # Document has zero folios: do not hallucinate, return score 0.0
            for p_idx in range(total_pages):
                entries[p_idx] = PrintedPageEntry(
                    page_index=p_idx,
                    printed_label=None,
                    numeric_value=None,
                    style="none",
                    source="none",
                    is_interpolated=False,
                )
            return PageMapResult(
                total_pages=total_pages,
                mapping=entries,
                consistency_score=0.0,
                has_roman_front_matter=False,
                detected_arabic_offset=None,
            )

        has_roman = False
        # First pass: assign detected folios
        for p_idx in range(total_pages):
            folio_str = folios.get(p_idx)
            num_val, style = cls._parse_label_token(folio_str)
            if style == "roman":
                has_roman = True

            entries[p_idx] = PrintedPageEntry(
                page_index=p_idx,
                printed_label=folio_str if folio_str else None,
                numeric_value=num_val,
                style=style,
                source="detected_folio" if folio_str else "none",
                is_interpolated=False,
            )

        # Interpolate gaps
        cls._interpolate_missing(entries, total_pages)

        # Score consistency
        score, detected_offset = cls._score_consistency(entries, total_pages)

        return PageMapResult(
            total_pages=total_pages,
            mapping=entries,
            consistency_score=score,
            has_roman_front_matter=has_roman,
            detected_arabic_offset=detected_offset,
        )

    @classmethod
    def _interpolate_missing(
        cls,
        entries: Dict[int, PrintedPageEntry],
        total_pages: int,
    ) -> None:
        """
        Interpolates unnumbered physical pages between two matching style anchors.
        """
        known_indices = [
            p for p in range(total_pages) if entries[p].numeric_value is not None
        ]
        if len(known_indices) < 2:
            return

        for k in range(len(known_indices) - 1):
            p_start = known_indices[k]
            p_end = known_indices[k + 1]
            e_start = entries[p_start]
            e_end = entries[p_end]

            # Check if same style and gap is linear
            if (
                e_start.style == e_end.style
                and e_start.style in ("arabic", "roman")
                and e_start.numeric_value is not None
                and e_end.numeric_value is not None
            ):
                page_diff = p_end - p_start
                val_diff = e_end.numeric_value - e_start.numeric_value
                if page_diff == val_diff and page_diff > 1:
                    # Linear contiguous run
                    for offset in range(1, page_diff):
                        p_mid = p_start + offset
                        val_mid = e_start.numeric_value + offset
                        if e_start.style == "arabic":
                            label_mid = str(val_mid)
                        else:
                            label_mid = int_to_roman(val_mid)

                        entries[p_mid] = PrintedPageEntry(
                            page_index=p_mid,
                            printed_label=label_mid,
                            numeric_value=val_mid,
                            style=e_start.style,
                            source="interpolated",
                            is_interpolated=True,
                        )

    @classmethod
    def _score_consistency(
        cls,
        entries: Dict[int, PrintedPageEntry],
        total_pages: int,
    ) -> Tuple[float, Optional[int]]:
        """
        Calculates monotonic consistency score and modal Arabic page offset.
        """
        arabic_pages = [
            (p, e.numeric_value)
            for p, e in entries.items()
            if e.style == "arabic" and e.numeric_value is not None
        ]
        roman_pages = [
            (p, e.numeric_value)
            for p, e in entries.items()
            if e.style == "roman" and e.numeric_value is not None
        ]

        total_mapped = len(arabic_pages) + len(roman_pages)
        if total_mapped == 0:
            return 0.0, None

        consistent_count = 0
        detected_offset: Optional[int] = None

        # Check Arabic monotonicity and offset
        if arabic_pages:
            offsets = [p - val for p, val in arabic_pages]
            # Find mode offset
            offset_counts = collections.Counter(offsets)
            mode_offset, mode_count = offset_counts.most_common(1)[0]
            detected_offset = mode_offset
            consistent_count += mode_count

        # Check Roman monotonicity
        if roman_pages:
            roman_sorted = sorted(roman_pages, key=lambda x: x[0])
            for i in range(len(roman_sorted)):
                if i == 0:
                    consistent_count += 1
                else:
                    prev_p, prev_v = roman_sorted[i - 1]
                    curr_p, curr_v = roman_sorted[i]
                    if (curr_p - prev_p) == (curr_v - prev_v):
                        consistent_count += 1

        score = float(consistent_count) / max(1, total_pages)
        return round(min(1.0, score), 4), detected_offset
