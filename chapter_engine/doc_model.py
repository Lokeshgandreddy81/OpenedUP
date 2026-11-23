"""
chapter_engine.doc_model

Deterministic, single-pass DocModel representing physical and layout structure
of a PDF document extracted using pypdfium2 (permissive Apache-2.0 / BSD-3-Clause).

Invariants:
- A PDF is opened exactly once per document.
- Zero network or LLM dependencies.
- Normalized coordinates [0.0, 1.0] from page top/left.
- Two-column reading order ordering.
- Deterministic JSON output.
- Caches results by sha256 + PARSER_VERSION.
"""

from __future__ import annotations

import bisect
import collections
import ctypes
import hashlib
import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

import pypdfium2 as pdfium
import pypdfium2.raw as pdfium_raw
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
    raw_toc: Optional[List[Any]] = Field(default=None)
    metadata: Dict[str, str] = Field(default_factory=dict)

    @classmethod
    def from_pdf(
        cls,
        pdf_source: Union[str, Path, bytes, Any],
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
        elif hasattr(pdf_source, "get_textpage") or hasattr(pdf_source, "get_text"):
            # Open document instance passed directly
            if sha256 is None:
                sha256 = "0" * 64
            if len(pdf_source) == 0:
                raise EmptyPdfError("PDF contains 0 pages")
            return cls._build_from_open_doc(doc=pdf_source, sha256=sha256)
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

        # Single open of the document via pypdfium2
        doc: Optional[Any] = None
        try:
            if pdf_path_str is not None:
                doc = pdfium.PdfDocument(pdf_path_str)
            else:
                assert pdf_bytes is not None
                doc = pdfium.PdfDocument(pdf_bytes)
        except Exception as e:
            err_msg = str(e).lower()
            if "password" in err_msg:
                raise EncryptedPdfError("PDF is password encrypted", path=pdf_path_str) from e
            raise CorruptPdfError(f"Failed to open PDF: {e}", path=pdf_path_str) from e

        try:
            if len(doc) == 0:
                raise EmptyPdfError("PDF contains 0 pages", path=pdf_path_str)

            model = cls._build_from_open_doc(doc=doc, sha256=sha256)
        finally:
            if doc is not None:
                try:
                    doc.close()
                except Exception:
                    pass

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
    def _build_from_open_doc(cls, doc: Any, sha256: str) -> DocModel:
        """
        Builds the DocModel from an open Document instance.
        """
        if len(doc) == 0:
            raise EmptyPdfError("PDF contains 0 pages")
        if hasattr(doc, "get_metadata_dict") or hasattr(doc, "get_page_label"):
            return cls._build_from_pypdfium(doc=doc, sha256=sha256)
        return cls._build_from_fitz_doc(doc=doc, sha256=sha256)

    @classmethod
    def _build_from_pypdfium(cls, doc: Any, sha256: str) -> DocModel:
        pages_list: List[EnginePage] = []
        font_char_counts: collections.Counter = collections.Counter()
        total_chars = 0
        total_area_pt2 = 0.0
        top_whitespace_list: List[float] = []

        total_pages = len(doc)
        buf = ctypes.create_string_buffer(256)
        flags = ctypes.c_int()

        for page_idx in range(total_pages):
            page = doc[page_idx]
            pw = float(page.get_width())
            ph = float(page.get_height())
            rot = int(page.get_rotation())
            page_area = max(1.0, pw * ph)
            total_area_pt2 += page_area

            # Label from pypdfium2
            label: Optional[str] = None
            try:
                raw_label = doc.get_page_label(page_idx)
                if raw_label:
                    label = str(raw_label).strip()
            except Exception:
                label = None

            textpage = page.get_textpage()
            raw_tp = textpage.raw
            full_text = textpage.get_text_range()

            raw_page_lines: List[Dict[str, Any]] = []
            page_char_count = 0
            page_non_printable_count = 0

            if full_text:
                last_end = 0
                line_spans: List[Tuple[str, int, int]] = []
                for m in re.finditer(r"\r\n|\r|\n", full_text):
                    s = last_end
                    e = m.start()
                    line_spans.append((full_text[s:e], s, e))
                    last_end = m.end()
                if last_end < len(full_text):
                    line_spans.append((full_text[last_end:], last_end, len(full_text)))

                for span_idx, (line_raw, start_idx, end_idx) in enumerate(line_spans):
                    line_str = line_raw.strip()
                    if not line_str:
                        continue

                    # Sub-segment line if there are large horizontal gaps (e.g. table columns)
                    sub_segments: List[List[int]] = []
                    cur_seg: List[int] = []
                    prev_x1: Optional[float] = None
                    for c_idx in range(start_idx, end_idx):
                        ch = full_text[c_idx]
                        if not ch.isspace():
                            try:
                                cb = textpage.get_charbox(c_idx)
                                cb_x0 = min(cb[0], cb[2])
                                cb_x1 = max(cb[0], cb[2])
                                cur_fs = float(pdfium_raw.FPDFText_GetFontSize(raw_tp, c_idx))
                                if prev_x1 is not None and (cb_x0 - prev_x1) > max(20.0, cur_fs * 2.0):
                                    if cur_seg:
                                        sub_segments.append(cur_seg)
                                        cur_seg = []
                                cur_seg.append(c_idx)
                                prev_x1 = cb_x1
                            except Exception:
                                pass
                    if cur_seg:
                        sub_segments.append(cur_seg)

                    for seg_idx, seg_chars in enumerate(sub_segments):
                        s_c = seg_chars[0]
                        e_c = seg_chars[-1] + 1
                        seg_text = full_text[s_c:e_c].strip()
                        if not seg_text:
                            continue

                        line_chars = len(seg_text)
                        page_char_count += line_chars
                        total_chars += line_chars

                        for ch in seg_text:
                            if not ch.isprintable() and not ch.isspace():
                                page_non_printable_count += 1

                        x0_min = 1e9
                        y0_min = 1e9
                        x1_max = -1e9
                        y1_max = -1e9
                        max_fs = 0.0
                        best_c_idx = None

                        for c_idx in seg_chars:
                            try:
                                cb = textpage.get_charbox(c_idx)
                                cb_x0 = min(cb[0], cb[2])
                                cb_x1 = max(cb[0], cb[2])
                                cb_y0 = min(cb[1], cb[3])
                                cb_y1 = max(cb[1], cb[3])
                                if cb_x0 < x0_min:
                                    x0_min = cb_x0
                                if cb_y0 < y0_min:
                                    y0_min = cb_y0
                                if cb_x1 > x1_max:
                                    x1_max = cb_x1
                                if cb_y1 > y1_max:
                                    y1_max = cb_y1

                                cur_fs = float(pdfium_raw.FPDFText_GetFontSize(raw_tp, c_idx))
                                if cur_fs > max_fs or best_c_idx is None:
                                    max_fs = cur_fs
                                    best_c_idx = c_idx
                            except Exception:
                                pass

                        fname = "Unknown"
                        is_bold = False
                        is_italic = False
                        fsize = max_fs

                        if best_c_idx is not None:
                            try:
                                weight = pdfium_raw.FPDFText_GetFontWeight(raw_tp, best_c_idx)
                                buflen = pdfium_raw.FPDFText_GetFontInfo(raw_tp, best_c_idx, buf, 256, ctypes.byref(flags))
                                if buflen > 0:
                                    fname = buf.value.decode("utf-8", errors="replace")
                                is_bold = (weight >= 700) or ("bold" in fname.lower()) or (flags.value & (1 << 18) != 0)
                                is_italic = ("italic" in fname.lower()) or ("oblique" in fname.lower()) or (flags.value & (1 << 6) != 0)
                            except Exception:
                                pass

                        if fsize <= 0.0:
                            fsize = max(6.0, round(abs(y1_max - y0_min), 1))

                        rounded_size = round(fsize * 2) / 2
                        font_char_counts[rounded_size] += line_chars

                        # Normalized coordinates from page top-left
                        nx0 = max(0.0, min(1.0, x0_min / pw))
                        ny0 = max(0.0, min(1.0, (ph - y1_max) / ph))
                        nx1 = max(0.0, min(1.0, x1_max / pw))
                        ny1 = max(0.0, min(1.0, (ph - y0_min) / ph))
                        norm_bbox = NormalizedBBox(
                            x0=round(nx0, 6),
                            y0=round(ny0, 6),
                            x1=round(nx1, 6),
                            y1=round(ny1, 6),
                        )

                        raw_page_lines.append({
                            "bbox": norm_bbox,
                            "text": seg_text,
                            "font_name": fname,
                            "font_size": fsize,
                            "is_bold": is_bold,
                            "is_italic": is_italic,
                            "block_order": span_idx,
                        })

            textpage.close()
            page.close()

            # Detect two-column layout & sort lines
            is_two_col, sorted_lines = cls._order_page_lines(raw_page_lines)

            # Build EngineLine objects with deterministic line_ids and clustered block_order
            engine_lines: List[EngineLine] = []
            current_block = 0
            for line_idx, (col_idx, l_data) in enumerate(sorted_lines):
                if line_idx > 0:
                    prev_col, prev_data = sorted_lines[line_idx - 1]
                    gap = l_data["bbox"].y0 - prev_data["bbox"].y1
                    dx0 = abs(l_data["bbox"].x0 - prev_data["bbox"].x0)
                    line_fs = float(l_data.get("font_size", 10.0))
                    max_gap = max(0.015, (line_fs * 1.5) / max(1.0, ph))
                    if col_idx != prev_col or gap > max_gap or dx0 > 0.05:
                        current_block += 1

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
                        block_order=current_block,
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

        if font_char_counts:
            body_font_size = float(font_char_counts.most_common(1)[0][0])
        else:
            body_font_size = 11.0

        if total_area_pt2 > 0:
            text_density = (float(total_chars) / total_area_pt2) * 1000.0
        else:
            text_density = 0.0

        if top_whitespace_list:
            top_whitespace_ratio = sum(top_whitespace_list) / len(top_whitespace_list)
        else:
            top_whitespace_ratio = 0.0

        raw_toc: List[Any] = []
        try:
            for b in doc.get_toc():
                dest = b.get_dest()
                target_idx = dest.get_index() if dest else 0
                raw_toc.append([int(b.level) + 1, b.get_title() or "", target_idx + 1])
        except Exception:
            raw_toc = []

        meta_dict: Dict[str, str] = {}
        try:
            raw_meta = doc.get_metadata_dict()
            if raw_meta:
                meta_dict = {str(k): str(v) for k, v in raw_meta.items() if v}
        except Exception:
            meta_dict = {}

        return cls(
            sha256=sha256,
            parser_version=PARSER_VERSION,
            total_pages=total_pages,
            body_font_size=round(body_font_size, 2),
            text_density=round(text_density, 4),
            top_whitespace_ratio=round(top_whitespace_ratio, 4),
            pages=pages_list,
            raw_toc=raw_toc,
            metadata=meta_dict,
        )

    @classmethod
    def _build_from_fitz_doc(cls, doc: Any, sha256: str) -> DocModel:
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

            label: Optional[str] = None
            try:
                raw_label = page.get_label()
                if raw_label:
                    label = str(raw_label).strip()
            except Exception:
                label = None

            dict_data = page.get_text("dict", sort=True)
            coord_w = float(dict_data.get("width") or pw)
            coord_h = float(dict_data.get("height") or ph)

            raw_page_lines: List[Dict[str, Any]] = []
            page_char_count = 0
            page_non_printable_count = 0

            blocks = dict_data.get("blocks", [])
            for b_idx, block in enumerate(blocks):
                if block.get("type") != 0:
                    continue
                for l_idx, line in enumerate(block.get("lines", [])):
                    spans = line.get("spans", [])
                    if not spans:
                        continue
                    full_line_text = "".join(s.get("text", "") for s in spans).strip()
                    if not full_line_text:
                        continue

                    primary_span = max(spans, key=lambda s: len(s.get("text", "")))
                    font_name = str(primary_span.get("font", "Unknown"))
                    font_size = float(primary_span.get("size", 10.0))
                    flags = int(primary_span.get("flags", 0))

                    is_bold = bool(flags & 16) or ("bold" in font_name.lower())
                    is_italic = bool(flags & 2) or ("italic" in font_name.lower() or "oblique" in font_name.lower())

                    line_chars = len(full_line_text)
                    page_char_count += line_chars
                    total_chars += line_chars
                    rounded_size = round(font_size * 2) / 2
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

            is_two_col, sorted_lines = cls._order_page_lines(raw_page_lines)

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

        if font_char_counts:
            body_font_size = float(font_char_counts.most_common(1)[0][0])
        else:
            body_font_size = 11.0

        if total_area_pt2 > 0:
            text_density = (float(total_chars) / total_area_pt2) * 1000.0
        else:
            text_density = 0.0

        if top_whitespace_list:
            top_whitespace_ratio = sum(top_whitespace_list) / len(top_whitespace_list)
        else:
            top_whitespace_ratio = 0.0

        raw_toc: List[Any] = []
        try:
            raw_toc = doc.get_toc() or []
        except Exception:
            raw_toc = []

        meta_dict: Dict[str, str] = {}
        try:
            meta = doc.metadata or {}
            meta_dict = {str(k): str(v) for k, v in meta.items() if v}
        except Exception:
            meta_dict = {}

        return cls(
            sha256=sha256,
            parser_version=PARSER_VERSION,
            total_pages=total_pages,
            body_font_size=round(body_font_size, 2),
            text_density=round(text_density, 4),
            top_whitespace_ratio=round(top_whitespace_ratio, 4),
            pages=pages_list,
            raw_toc=raw_toc,
            metadata=meta_dict,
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

        # Precompute bounding coordinates for scalar speed
        line_coords = [(l["bbox"].x0, l["bbox"].x1) for l in lines]
        n_total = len(lines)

        for step in range(search_start, search_end + 1):
            x = step / 100.0
            x_left = x + 0.015
            x_right = x - 0.015
            n_left = 0
            n_right = 0
            n_straddling = 0
            for bx0, bx1 in line_coords:
                if bx1 <= x_left:
                    n_left += 1
                if bx0 >= x_right:
                    n_right += 1
                if bx0 < x_right and bx1 > x_left:
                    n_straddling += 1

            if n_left >= 3 and n_right >= 3:
                # Penalize straddling lines heavily
                score = n_left + n_right - (3 * n_straddling)
                if score > best_score:
                    best_score = score
                    best_split = x

        # Two-column threshold verification
        is_two_col = False
        if best_split is not None:
            x_left = best_split + 0.015
            x_right = best_split - 0.015
            n_left = sum(1 for bx0, bx1 in line_coords if bx1 <= x_left)
            n_right = sum(1 for bx0, bx1 in line_coords if bx0 >= x_right)
            n_straddling = sum(1 for bx0, bx1 in line_coords if bx0 < x_right and bx1 > x_left)
            col_ratio = float(n_left + n_right) / max(1, n_total)
            if col_ratio >= TWO_COLUMN_LINE_THRESHOLD and n_straddling <= n_total * 0.25:
                is_two_col = True

        if is_two_col and best_split is not None:
            x_left = best_split + 0.015
            x_right = best_split - 0.015
            left_col = []
            right_col = []
            left_col_ids = set()
            right_col_ids = set()

            for l in lines:
                bx0 = l["bbox"].x0
                bx1 = l["bbox"].x1
                if bx1 <= x_left:
                    left_col.append(l)
                    left_col_ids.add(id(l))
                elif bx0 >= x_right:
                    right_col.append(l)
                    right_col_ids.add(id(l))

            if not left_col or not right_col:
                # Degenerate split with empty column: treat as single column
                sorted_single = sorted(lines, key=lambda l: (l["bbox"].y0, l["bbox"].x0))
                return False, [(0, l) for l in sorted_single]

            # Top cut is minimum y0 of column content
            top_cut = min(min(l["bbox"].y0 for l in left_col), min(l["bbox"].y0 for l in right_col))
            bottom_cut = max(max(l["bbox"].y1 for l in left_col), max(l["bbox"].y1 for l in right_col))

            top_lines = []
            bottom_lines = []
            top_ids = set()
            bottom_ids = set()
            for l in lines:
                lid = id(l)
                if lid not in left_col_ids and lid not in right_col_ids:
                    by0 = l["bbox"].y0
                    by1 = l["bbox"].y1
                    if by1 <= top_cut + Y_TOLERANCE:
                        top_lines.append(l)
                        top_ids.add(lid)
                    elif by0 >= bottom_cut - Y_TOLERANCE:
                        bottom_lines.append(l)
                        bottom_ids.add(lid)

            # Any remaining straddlers in the middle are placed in left/right col by position
            middle_straddlers = [
                l
                for l in lines
                if id(l) not in left_col_ids and id(l) not in right_col_ids and id(l) not in top_ids and id(l) not in bottom_ids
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
