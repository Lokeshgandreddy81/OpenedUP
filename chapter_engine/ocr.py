"""
chapter_engine.ocr

Scanned-PDF detection and OCR-to-DocModel ingestion path (Phase 6 Step 6).
Detects missing/garbage text layers via DocModel page quality flags, accepts
any pluggable OcrEngine returning word/line boxes with OCR confidence, and
builds a standard DocModel that feeds into the exact same signal & reconciliation
pipeline (plus ocr_confidence metadata).

No third-party OCR dependency is installed or hardcoded here; installing an
OCR engine (e.g. Tesseract / RapidOCR) requires human license approval.
"""

from __future__ import annotations

import hashlib
from typing import Dict, List, Optional, Protocol, Tuple

from pydantic import BaseModel, Field

from chapter_engine.config import PARSER_VERSION
from chapter_engine.doc_model import (
    DocModel,
    EngineLine,
    EnginePage,
    NormalizedBBox,
    PageQuality,
)


class OcrWordBox(BaseModel):
    text: str
    x0: float = Field(..., ge=0.0, le=1.0)
    y0: float = Field(..., ge=0.0, le=1.0)
    x1: float = Field(..., ge=0.0, le=1.0)
    y1: float = Field(..., ge=0.0, le=1.0)
    confidence: float = Field(..., ge=0.0, le=1.0)
    font_size_est: float = Field(11.0, gt=0.0)
    is_bold: bool = False


class OcrPageResult(BaseModel):
    page_index: int = Field(..., ge=0)
    width: float = Field(612.0, gt=0.0)
    height: float = Field(792.0, gt=0.0)
    words: List[OcrWordBox] = Field(default_factory=list)
    mean_confidence: float = Field(0.0, ge=0.0, le=1.0)


class OcrEngine(Protocol):
    name: str

    def ocr_page(self, pdf_source: object, page_index: int) -> OcrPageResult:
        ...


class ScanDetectionResult(BaseModel):
    is_scanned: bool
    scanned_page_indices: List[int] = Field(default_factory=list)
    needs_ocr_ratio: float = 0.0


def detect_scanned_pages(
    doc_model: DocModel,
    min_needs_ocr_ratio: float = 0.50,
) -> ScanDetectionResult:
    """
    Detects pages with missing or garbage text layers using DocModel.pages[i].quality.needs_ocr.
    """
    if doc_model.total_pages <= 0:
        return ScanDetectionResult(is_scanned=False, scanned_page_indices=[], needs_ocr_ratio=0.0)
    scanned = [p.page_index for p in doc_model.pages if p.quality.needs_ocr]
    ratio = len(scanned) / float(doc_model.total_pages)
    return ScanDetectionResult(
        is_scanned=(ratio >= min_needs_ocr_ratio or len(scanned) > 0),
        scanned_page_indices=scanned,
        needs_ocr_ratio=round(ratio, 4),
    )


def _group_words_into_lines(
    page_index: int,
    words: List[OcrWordBox],
    y_merge_tol: float = 0.015,
) -> Tuple[List[EngineLine], Dict[str, float]]:
    """
    Groups OCR word boxes into deterministic reading-order EngineLine objects
    and returns (lines, line_id -> mean_ocr_confidence).
    """
    if not words:
        return [], {}

    sorted_words = sorted(words, key=lambda w: (round(w.y0, 3), w.x0))
    rows: List[List[OcrWordBox]] = []
    for w in sorted_words:
        if not w.text.strip():
            continue
        if not rows:
            rows.append([w])
            continue
        last_y = sum(item.y0 for item in rows[-1]) / len(rows[-1])
        if abs(w.y0 - last_y) <= y_merge_tol:
            rows[-1].append(w)
        else:
            rows.append([w])

    lines: List[EngineLine] = []
    line_confs: Dict[str, float] = {}
    for idx, row in enumerate(rows):
        row.sort(key=lambda w: w.x0)
        text = " ".join(w.text.strip() for w in row if w.text.strip())
        if not text:
            continue
        x0 = max(0.0, min(1.0, min(w.x0 for w in row)))
        y0 = max(0.0, min(1.0, min(w.y0 for w in row)))
        x1 = max(x0, min(1.0, max(w.x1 for w in row)))
        y1 = max(y0, min(1.0, max(w.y1 for w in row)))
        mean_fs = sum(w.font_size_est for w in row) / len(row)
        mean_conf = sum(w.confidence for w in row) / len(row)
        bold_votes = sum(1 for w in row if w.is_bold)
        lid = f"ocr_p{page_index}_l{idx}"
        lines.append(
            EngineLine(
                line_id=lid,
                bbox=NormalizedBBox(x0=round(x0, 5), y0=round(y0, 5), x1=round(x1, 5), y1=round(y1, 5)),
                text=text,
                font_name="OCR-Detected",
                font_size=round(mean_fs, 2),
                is_bold=(bold_votes * 2 >= len(row)),
                is_italic=False,
                block_order=idx,
                column_index=0,
                is_header=False,
                is_footer=False,
            )
        )
        line_confs[lid] = round(mean_conf, 4)

    return lines, line_confs


def build_doc_model_with_ocr(
    doc_model: DocModel,
    ocr_pages: Dict[int, OcrPageResult],
) -> Tuple[DocModel, Dict[int, float], Dict[str, float]]:
    """
    Merges OCR page results into a DocModel so scanned pages enter the exact same
    signal and reconciliation pipeline.
    Returns (updated_doc_model, page_ocr_confidence_map, line_ocr_confidence_map).
    """
    new_pages: List[EnginePage] = []
    page_confs: Dict[int, float] = {}
    all_line_confs: Dict[str, float] = {}
    font_char_counts: Dict[float, int] = {}

    for page in doc_model.pages:
        if page.page_index in ocr_pages:
            ocr_res = ocr_pages[page.page_index]
            lines, lconfs = _group_words_into_lines(page.page_index, ocr_res.words)
            all_line_confs.update(lconfs)
            p_conf = (
                ocr_res.mean_confidence
                if ocr_res.mean_confidence > 0.0
                else (sum(lconfs.values()) / len(lconfs) if lconfs else 0.0)
            )
            page_confs[page.page_index] = round(p_conf, 4)
            char_count = sum(len(ln.text) for ln in lines)
            new_page = EnginePage(
                page_index=page.page_index,
                width=ocr_res.width or page.width,
                height=ocr_res.height or page.height,
                rotation=page.rotation,
                page_label=page.page_label,
                lines=lines,
                quality=PageQuality(
                    char_count=char_count,
                    non_printable_ratio=0.0,
                    needs_ocr=(char_count == 0 or p_conf < 0.35),
                ),
                is_two_column=False,
            )
            new_pages.append(new_page)
        else:
            page_confs[page.page_index] = 1.0
            new_pages.append(page)

        for ln in new_pages[-1].lines:
            fs = round(ln.font_size, 1)
            font_char_counts[fs] = font_char_counts.get(fs, 0) + len(ln.text)

    body_fs = (
        max(font_char_counts.items(), key=lambda kv: kv[1])[0]
        if font_char_counts
        else doc_model.body_font_size
    )
    sha = doc_model.sha256 or hashlib.sha256(b"ocr").hexdigest()
    updated = DocModel(
        sha256=sha,
        parser_version=f"{PARSER_VERSION}+ocr",
        total_pages=len(new_pages),
        body_font_size=float(body_fs),
        text_density=doc_model.text_density,
        top_whitespace_ratio=doc_model.top_whitespace_ratio,
        pages=new_pages,
    )
    return updated, page_confs, all_line_confs
