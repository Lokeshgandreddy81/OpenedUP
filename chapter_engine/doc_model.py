"""
chapter_engine.doc_model

Deterministic, single-pass DocModel representing physical and layout structure
of a PDF document extracted using PyMuPDF (fitz).

Invariants:
- A PDF is opened exactly once per document.
- Zero network or LLM dependencies.
- Normalized coordinates [0.0, 1.0] from page top/left.
- Two-column reading order ordering.
- Deterministic JSON output.
- Caches results by sha256 + PARSER_VERSION.
"""

from __future__ import annotations

import collections
import hashlib
import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

import fitz  # PyMuPDF
from pydantic import BaseModel, Field, model_validator

from chapter_engine.config import (
    COLUMN_SPLIT_SEARCH_MAX,
    COLUMN_SPLIT_SEARCH_MIN,
    DEFAULT_CACHE_DIR,
    PARSER_VERSION,
    TWO_COLUMN_LINE_THRESHOLD,
    Y_TOLERANCE,
)
from chapter_engine.errors import CorruptPdfError, EmptyPdfError, EncryptedPdfError


class NormalizedBBox(BaseModel):
    """
    Normalized bounding box where x0, y0, x1, y1 are page fractions in [0.0, 1.0].
    y0 is distance from page top; x0 is distance from page left.
    """
    x0: float = Field(..., ge=0.0, le=1.0)
    y0: float = Field(..., ge=0.0, le=1.0)
    x1: float = Field(..., ge=0.0, le=1.0)
    y1: float = Field(..., ge=0.0, le=1.0)

    @classmethod
    def from_points(
        cls,
        bbox: Tuple[float, float, float, float],
        page_width: float,
        page_height: float,
    ) -> NormalizedBBox:
        bx0, by0, bx1, by1 = bbox
        pw = max(1e-6, page_width)
        ph = max(1e-6, page_height)
        nx0 = max(0.0, min(1.0, bx0 / pw))
        ny0 = max(0.0, min(1.0, by0 / ph))
        nx1 = max(0.0, min(1.0, bx1 / pw))
        ny1 = max(0.0, min(1.0, by1 / ph))
        # Ensure ordered
        if nx1 < nx0:
            nx0, nx1 = nx1, nx0
        if ny1 < ny0:
            ny0, ny1 = ny1, ny0
        return cls(x0=round(nx0, 6), y0=round(ny0, 6), x1=round(nx1, 6), y1=round(ny1, 6))


class EngineLine(BaseModel):
    """
    Extracted textual line with geometric and typographic features.
    """
    line_id: str = Field(..., description="Deterministic unique identifier e.g. p7_l3")
    bbox: NormalizedBBox
    text: str
    font_name: str
    font_size: float = Field(..., gt=0.0)
    is_bold: bool = False
    is_italic: bool = False
    block_order: int = Field(0, ge=0)
    column_index: int = Field(0, ge=0)
    is_header: bool = False
    is_footer: bool = False


class PageQuality(BaseModel):
    """
    Text layer quality assessment for a page.
    """
    char_count: int = Field(..., ge=0)
    non_printable_ratio: float = Field(..., ge=0.0, le=1.0)
    needs_ocr: bool = False


class EnginePage(BaseModel):
    """
    Extracted page containing geometric lines and metadata.
    """
    page_index: int = Field(..., ge=0, description="0-based physical page index")
    width: float = Field(..., gt=0.0)
    height: float = Field(..., gt=0.0)
    rotation: int = Field(0, ge=0)
    page_label: Optional[str] = None
    lines: List[EngineLine] = Field(default_factory=list)
    quality: PageQuality
    is_two_column: bool = False


class DocModel(BaseModel):
    """
    Deterministic document model parsed from a PDF.
    """
    sha256: str = Field(..., min_length=64, max_length=64)
    parser_version: str = Field(PARSER_VERSION)
    total_pages: int = Field(..., ge=1)
    body_font_size: float = Field(..., gt=0.0)
    text_density: float = Field(..., ge=0.0, description="Chars per 1,000 pt^2 page area")
    top_whitespace_ratio: float = Field(..., ge=0.0, le=1.0)
    pages: List[EnginePage] = Field(..., min_length=1)

    @classmethod
    def from_pdf(
        cls,
        pdf_source: Union[str, Path, bytes],
        sha256: Optional[str] = None,
        cache_dir: Optional[Union[str, Path]] = DEFAULT_CACHE_DIR,
        force_reparse: bool = False,
    ) -> DocModel:
        """
        Parses a PDF into a DocModel in exactly one pass.
        Checks and writes to cache unless cache_dir is None or force_reparse is True.
        """
        # Determine sha256 and source type
        pdf_bytes: Optional[bytes] = None
        pdf_path_str: Optional[str] = None

        if isinstance(pdf_source, (str, Path)):
            path_obj = Path(pdf_source)
            if not path_obj.exists():
                raise CorruptPdfError(f"File not found: {path_obj}", path=str(path_obj))
            file_size = path_obj.stat().st_size
            if file_size == 0:
                raise EmptyPdfError("File size is 0 bytes", path=str(path_obj))
            pdf_path_str = str(path_obj)
            if sha256 is None:
                hasher = hashlib.sha256()
                with open(path_obj, "rb") as f:
                    while chunk := f.read(65536):
                        hasher.update(chunk)
                sha256 = hasher.hexdigest()
        elif isinstance(pdf_source, bytes):
            if len(pdf_source) == 0:
                raise EmptyPdfError("Input bytes buffer is 0 bytes")
            pdf_bytes = pdf_source
            if sha256 is None:
                sha256 = hashlib.sha256(pdf_source).hexdigest()
        else:
            raise ValueError(f"Unsupported pdf_source type: {type(pdf_source)}")

        # Check cache
        cache_path: Optional[Path] = None
        if cache_dir is not None and not force_reparse:
            cache_dir_path = Path(cache_dir)
            cache_path = cache_dir_path / f"{sha256}_{PARSER_VERSION}.json"
            if cache_path.exists():
                try:
                    with open(cache_path, "r", encoding="utf-8") as f:
                        cached_json = f.read()
                    cached_model = cls.model_validate_json(cached_json)
                    if cached_model.sha256 == sha256 and cached_model.parser_version == PARSER_VERSION:
                        return cached_model
                except Exception:
                    # Stale or corrupt cache file, fall through to re-parse
                    pass

        # Single open of the document
        doc: Optional[fitz.Document] = None
        try:
            if pdf_path_str is not None:
                doc = fitz.open(pdf_path_str)
            else:
                doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        except Exception as e:
            raise CorruptPdfError(f"Failed to open PDF: {e}", path=pdf_path_str) from e

        try:
            if doc.is_encrypted:
                raise EncryptedPdfError("PDF is password encrypted", path=pdf_path_str)
            if len(doc) == 0:
                raise EmptyPdfError("PDF contains 0 pages", path=pdf_path_str)

            model = cls._build_from_open_doc(doc=doc, sha256=sha256)
        finally:
            if doc is not None:
                doc.close()

        # Write to cache if enabled
        if cache_path is not None:
            try:
                cache_path.parent.mkdir(parents=True, exist_ok=True)
                tmp_cache = cache_path.with_suffix(".tmp")
                with open(tmp_cache, "w", encoding="utf-8") as f:
                    f.write(model.model_dump_json(indent=2))
                os.replace(tmp_cache, cache_path)
            except Exception:
                # Cache write failures should not abort successful parse
                pass

        return model

    @classmethod
    def _build_from_open_doc(cls, doc: fitz.Document, sha256: str) -> DocModel:
        """
        Builds the DocModel from an open PyMuPDF Document instance.
        """
        pages_list: List[EnginePage] = []
        font_char_counts: collections.Counter = collections.Counter()
        total_chars = 0
        total_area_pt2 = 0.0
        top_whitespace_list: List[float] = []

        total_pages = len(doc)
        for page_idx in range(total_pages):
            page = doc[page_idx]
            pw = float(page.rect.width)
            ph = float(page.rect.height)
            rot = int(page.rotation)
            page_area = max(1.0, pw * ph)
            total_area_pt2 += page_area

            # Label from fitz
            label: Optional[str] = None
            try:
                raw_label = page.get_label()
                if raw_label:
                    label = str(raw_label).strip()
            except Exception:
                label = None

            # Extract blocks & lines using sort=True
            dict_data = page.get_text("dict", sort=True)
            coord_w = float(dict_data.get("width") or pw)
            coord_h = float(dict_data.get("height") or ph)

            raw_page_lines: List[Dict[str, Any]] = []
            page_char_count = 0
            page_non_printable_count = 0

            blocks = dict_data.get("blocks", [])
            for b_idx, block in enumerate(blocks):
                if block.get("type") != 0:  # 0 is text block
                    continue
                for l_idx, line in enumerate(block.get("lines", [])):
                    spans = line.get("spans", [])
                    if not spans:
                        continue
                    full_line_text = "".join(s.get("text", "") for s in spans).strip()
                    if not full_line_text:
                        continue

                    # Typographic features from primary span
                    # Pick largest span or first span
                    primary_span = max(spans, key=lambda s: len(s.get("text", "")))
                    font_name = str(primary_span.get("font", "Unknown"))
                    font_size = float(primary_span.get("size", 10.0))
                    flags = int(primary_span.get("flags", 0))

                    is_bold = bool(flags & 16) or ("bold" in font_name.lower())
                    is_italic = bool(flags & 2) or ("italic" in font_name.lower() or "oblique" in font_name.lower())

                    # Quality stats & font count
                    line_chars = len(full_line_text)
                    page_char_count += line_chars
                    total_chars += line_chars
                    rounded_size = round(font_size * 2) / 2  # round to nearest 0.5pt
                    font_char_counts[rounded_size] += line_chars

                    for ch in full_line_text:
                        if not ch.isprintable() and not ch.isspace():
                            page_non_printable_count += 1

                    line_bbox = line.get("bbox")
                    norm_bbox = NormalizedBBox.from_points(line_bbox, coord_w, coord_h)

                    raw_page_lines.append({
                        "bbox": norm_bbox,
                        "text": full_line_text,
                        "font_name": font_name,
                        "font_size": font_size,
                        "is_bold": is_bold,
                        "is_italic": is_italic,
                        "block_order": b_idx,
                    })

            # Detect two-column layout & sort lines
            is_two_col, sorted_lines = cls._order_page_lines(raw_page_lines)

            # Build EngineLine objects with deterministic line_ids
            engine_lines: List[EngineLine] = []
            for line_idx, (col_idx, l_data) in enumerate(sorted_lines):
                line_id = f"p{page_idx}_l{line_idx}"
                engine_lines.append(
                    EngineLine(
                        line_id=line_id,
                        bbox=l_data["bbox"],
                        text=l_data["text"],
                        font_name=l_data["font_name"],
                        font_size=l_data["font_size"],
                        is_bold=l_data["is_bold"],
                        is_italic=l_data["is_italic"],
                        block_order=l_data["block_order"],
                        column_index=col_idx,
                    )
                )

            # Page quality
            non_printable_ratio = (
                float(page_non_printable_count) / max(1, page_char_count)
                if page_char_count > 0
                else 0.0
            )
            needs_ocr = (page_char_count < 15) or (non_printable_ratio > 0.30)

            quality = PageQuality(
                char_count=page_char_count,
                non_printable_ratio=round(non_printable_ratio, 4),
                needs_ocr=needs_ocr,
            )

            # Top whitespace ratio
            if engine_lines:
                page_top_y = min(line.bbox.y0 for line in engine_lines)
                top_whitespace_list.append(page_top_y)

            pages_list.append(
                EnginePage(
                    page_index=page_idx,
                    width=round(pw, 2),
                    height=round(ph, 2),
                    rotation=rot,
                    page_label=label,
                    lines=engine_lines,
                    quality=quality,
                    is_two_column=is_two_col,
                )
            )

        # Derived document-level properties
        if font_char_counts:
            body_font_size = float(font_char_counts.most_common(1)[0][0])
        else:
            body_font_size = 11.0

        # Text density: chars per 1,000 pt^2
        if total_area_pt2 > 0:
            text_density = (float(total_chars) / total_area_pt2) * 1000.0
        else:
            text_density = 0.0

        if top_whitespace_list:
            top_whitespace_ratio = sum(top_whitespace_list) / len(top_whitespace_list)
        else:
            top_whitespace_ratio = 0.0

        return cls(
            sha256=sha256,
            parser_version=PARSER_VERSION,
            total_pages=total_pages,
            body_font_size=round(body_font_size, 2),
            text_density=round(text_density, 4),
            top_whitespace_ratio=round(top_whitespace_ratio, 4),
            pages=pages_list,
        )

    @staticmethod
    def _order_page_lines(
        lines: List[Dict[str, Any]],
    ) -> Tuple[bool, List[Tuple[int, Dict[str, Any]]]]:
        """
        Detects if a page has a two-column layout. If so, assigns column_index (0 or 1)
        and orders lines column-by-column:
        1. Top header / title lines (above the columns)
        2. Column 0 lines (left column, top-to-bottom)
        3. Column 1 lines (right column, top-to-bottom)
        4. Bottom footer lines (below the columns)

        If single column, returns (False, [(0, line), ...]) sorted top-to-bottom.
        """
        if len(lines) < 6:
            sorted_single = sorted(lines, key=lambda l: (l["bbox"].y0, l["bbox"].x0))
            return False, [(0, l) for l in sorted_single]

        best_split: Optional[float] = None
        best_score = -1

        # Search for vertical gutter dividing lines into left and right columns
        search_start = int(COLUMN_SPLIT_SEARCH_MIN * 100)
        search_end = int(COLUMN_SPLIT_SEARCH_MAX * 100)

        for step in range(search_start, search_end + 1):
            x = step / 100.0
            left_lines = [l for l in lines if l["bbox"].x1 <= x + 0.015]
            right_lines = [l for l in lines if l["bbox"].x0 >= x - 0.015]
            straddling = [
                l
                for l in lines
                if l["bbox"].x0 < x - 0.015 and l["bbox"].x1 > x + 0.015
            ]

            if len(left_lines) >= 3 and len(right_lines) >= 3:
                # Penalize straddling lines heavily
                score = len(left_lines) + len(right_lines) - (3 * len(straddling))
                if score > best_score:
                    best_score = score
                    best_split = x

        # Two-column threshold verification
        is_two_col = False
        if best_split is not None:
            left_lines = [l for l in lines if l["bbox"].x1 <= best_split + 0.015]
            right_lines = [l for l in lines if l["bbox"].x0 >= best_split - 0.015]
            straddling = [
                l
                for l in lines
                if l["bbox"].x0 < best_split - 0.015 and l["bbox"].x1 > best_split + 0.015
            ]
            col_ratio = float(len(left_lines) + len(right_lines)) / max(1, len(lines))
            if col_ratio >= TWO_COLUMN_LINE_THRESHOLD and len(straddling) <= len(lines) * 0.25:
                is_two_col = True

        if is_two_col and best_split is not None:
            left_col = [l for l in lines if l["bbox"].x1 <= best_split + 0.015]
            right_col = [l for l in lines if l["bbox"].x0 >= best_split - 0.015]

            # Top cut is minimum y0 of column content
            top_cut = min(min(l["bbox"].y0 for l in left_col), min(l["bbox"].y0 for l in right_col))
            bottom_cut = max(max(l["bbox"].y1 for l in left_col), max(l["bbox"].y1 for l in right_col))

            top_lines = [
                l
                for l in lines
                if l["bbox"].y1 <= top_cut + Y_TOLERANCE and l not in left_col and l not in right_col
            ]
            bottom_lines = [
                l
                for l in lines
                if l["bbox"].y0 >= bottom_cut - Y_TOLERANCE and l not in left_col and l not in right_col
            ]
            # Any remaining straddlers in the middle are placed in left col by position
            middle_straddlers = [
                l
                for l in lines
                if l not in left_col and l not in right_col and l not in top_lines and l not in bottom_lines
            ]
            for ms in middle_straddlers:
                if (ms["bbox"].x0 + ms["bbox"].x1) / 2.0 < best_split:
                    left_col.append(ms)
                else:
                    right_col.append(ms)

            ordered: List[Tuple[int, Dict[str, Any]]] = []
            # 1. Top matter
            ordered.extend((0, l) for l in sorted(top_lines, key=lambda l: (l["bbox"].y0, l["bbox"].x0)))
            # 2. Left column
            ordered.extend((0, l) for l in sorted(left_col, key=lambda l: (l["bbox"].y0, l["bbox"].x0)))
            # 3. Right column
            ordered.extend((1, l) for l in sorted(right_col, key=lambda l: (l["bbox"].y0, l["bbox"].x0)))
            # 4. Bottom matter
            ordered.extend((0, l) for l in sorted(bottom_lines, key=lambda l: (l["bbox"].y0, l["bbox"].x0)))

            return True, ordered

        # Single column layout: sort top-to-bottom, left-to-right
        sorted_single = sorted(lines, key=lambda l: (l["bbox"].y0, l["bbox"].x0))
        return False, [(0, l) for l in sorted_single]
