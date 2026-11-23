"""
chapter_engine.reconciliation.cascade

Step 1 of Phase 5: Verification-first cascade controller.
Runs cheap signals first (bookmarks, then printed TOC) and verifies each claimed
boundary against physical page heading evidence in DocModel before escalating to
global typography / page-shape / sequence signals.

Guarantees:
- Single PDF open pass (DocModel + bookmarks extracted from one pypdfium2 Document handle).
- Zero network or LLM calls.
- Deterministic execution.
"""

from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple, Union

import os
import pypdfium2 as pdfium
from pydantic import BaseModel, Field

from chapter_engine.doc_model import DocModel, EngineLine, EnginePage
from chapter_engine.headers_footers import HeaderFooterModel, HeaderFooterResult
from chapter_engine.page_map import PageMapModel, PageMapResult
from chapter_engine.signals.bookmarks import extract_bookmarks
from chapter_engine.signals.page_shape import PageShapeModel, analyze_page_shape
from chapter_engine.signals.printed_toc import extract_printed_toc
from chapter_engine.signals.sequence import (
    SequenceAnalysisResult,
    analyze_sequences,
    augment_candidates_with_sequence_evidence,
)
from chapter_engine.signals.typography import extract_typography_candidates

try:
    from python.src.chapter_schemas import Candidate, SignalSource
except ImportError:
    from chapter_schemas import Candidate, SignalSource


_CONFIG_DIR = Path(__file__).resolve().parent.parent / "config"
_DEFAULT_RECON_CONFIG = _CONFIG_DIR / "reconciliation.json"
_DEFAULT_TOC_KEYWORDS = _CONFIG_DIR / "toc_keywords.json"

_LEADING_NUM_RE = re.compile(
    r"^(?:"
    r"(?:chapter|kapitel|chapitre|capitulo|capítulo|capitolo|glava|rozdział|глава|"
    r"part|parte|partie|teil|book|buch|livre|libro|volume|vol\.?|appendix|anhang|annexe|apéndice|section)\s+"
    r")?(?:[0-9]+(?:\.[0-9]+)*|[ivxlcdm]+|[a-z])(?:[\.\:\-\—\–\s]+|$)",
    re.IGNORECASE,
)
_PUNCT_RE = re.compile(r"[^\w\s]", re.UNICODE)
_WS_RE = re.compile(r"\s+")


def load_reconciliation_config(config_path: Optional[Union[str, Path]] = None) -> Dict[str, Any]:
    path = Path(config_path) if config_path is not None else _DEFAULT_RECON_CONFIG
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def load_toc_heading_phrases() -> Set[str]:
    with open(_DEFAULT_TOC_KEYWORDS, "r", encoding="utf-8") as f:
        data = json.load(f)
    phrases: Set[str] = set()
    for section_key in ("toc_headings", "list_of_figures_headings", "list_of_tables_headings"):
        lang_map = data.get(section_key, {})
        for vals in lang_map.values():
            for v in vals:
                phrases.add(normalize_heading_text(v, strip_prefix=False))
    return phrases


def normalize_heading_text(text: str, strip_prefix: bool = True) -> str:
    s = unicodedata.normalize("NFKC", text or "").casefold().strip()
    if strip_prefix:
        stripped = _LEADING_NUM_RE.sub("", s).strip()
        if stripped:
            s = stripped
    s = _PUNCT_RE.sub(" ", s)
    s = _WS_RE.sub(" ", s).strip()
    return s


from functools import lru_cache


@lru_cache(maxsize=8192)
def _norm_cached(text: str, strip_prefix: bool) -> str:
    return normalize_heading_text(text, strip_prefix=strip_prefix)


@lru_cache(maxsize=16384)
def title_similarity(a: str, b: str) -> float:
    na_raw = _norm_cached(a, False)
    nb_raw = _norm_cached(b, False)
    if not na_raw or not nb_raw:
        return 0.0
    if na_raw == nb_raw:
        return 1.0

    na = _norm_cached(a, True)
    nb = _norm_cached(b, True)
    if na and nb and na == nb:
        return 1.0

    # Exact upper-bound fast path: SequenceMatcher.real_quick_ratio() is mathematically >= ratio()
    sm_raw = SequenceMatcher(None, na_raw, nb_raw)
    if sm_raw.real_quick_ratio() < 0.30 and (not na or not nb):
        return 0.0

    # Containment bonus when heading is split across lines (e.g. "Chapter 1" + subtitle)
    contain = 0.0
    if na and nb and len(min(na, nb, key=len)) >= 4:
        if na in nb or nb in na:
            contain = max(min(len(na), len(nb)) / max(len(na), len(nb)), 0.78)

    raw_ratio = sm_raw.ratio() if sm_raw.quick_ratio() > contain else 0.0
    best = max(raw_ratio, contain)

    if na and nb:
        if na == na_raw and nb == nb_raw:
            stripped_ratio = raw_ratio
        else:
            sm_strip = SequenceMatcher(None, na, nb)
            stripped_ratio = sm_strip.ratio() if sm_strip.quick_ratio() > best else 0.0
        if stripped_ratio > best:
            best = stripped_ratio

    return best


def get_body_lines(page: EnginePage) -> List[EngineLine]:
    return [ln for ln in page.lines if not ln.is_header and not ln.is_footer and ln.text.strip()]


def merge_adjacent_heading_text(lines: List[EngineLine], idx: int, page_height: float) -> str:
    """
    Merges multi-line divider/chapter headings (e.g. 'PART I' + 'FOUNDATIONS')
    when vertically contiguous (delta_y_pt < 2.5 * font_size).
    """
    base = lines[idx]
    parts = [base.text.strip()]
    if idx + 1 < len(lines) and page_height > 0:
        nxt = lines[idx + 1]
        dy_pt = (nxt.bbox.y0 - base.bbox.y1) * page_height
        same_col = nxt.column_index == base.column_index
        if same_col and -base.font_size * 0.5 <= dy_pt < 2.5 * max(base.font_size, nxt.font_size, 1.0):
            if nxt.font_size >= base.font_size * 0.75 or nxt.is_bold:
                if len(nxt.text.strip()) <= 100:
                    parts.append(nxt.text.strip())
    return " ".join(parts)


class VerificationMatch(BaseModel):
    is_verified: bool = False
    verified_page_index: int
    matched_line_id: Optional[str] = None
    matched_y: float = 0.0
    matched_text: Optional[str] = None
    title_sim: float = 0.0
    heading_strength: float = 0.0


def verify_candidate_at_target_page(
    candidate: Candidate,
    doc_model: DocModel,
    page_window: int = 1,
    min_title_sim: float = 0.55,
    exclude_pages: Optional[Set[int]] = None,
) -> VerificationMatch:
    """
    Verifies a claimed boundary (bookmark or TOC entry) against actual non-header/footer
    lines in DocModel within [p - page_window, p + page_window].
    Never matches a line on an excluded TOC source page (self-match guard).
    """
    total_pages = doc_model.total_pages
    target_p = max(0, min(total_pages - 1, candidate.candidate_page_index))
    excluded = set(exclude_pages or set())

    # Self-match guard: if candidate came from a printed TOC page, never match own TOC page
    for ev in candidate.signals:
        if ev.details and "toc_page_index" in ev.details:
            try:
                excluded.add(int(ev.details["toc_page_index"]))
            except (TypeError, ValueError):
                pass

    p_lo = max(0, target_p - max(0, page_window))
    p_hi = min(total_pages - 1, target_p + max(0, page_window))
    body_fs = max(doc_model.body_font_size, 1.0)

    best: Optional[VerificationMatch] = None
    best_score = -1.0

    for p in range(p_lo, p_hi + 1):
        if p in excluded:
            continue
        page = doc_model.pages[p]
        body_lines = get_body_lines(page)
        for idx, line in enumerate(body_lines):
            sim_single = title_similarity(candidate.title, line.text)
            merged_text = merge_adjacent_heading_text(body_lines, idx, page.height)
            sim_merged = title_similarity(candidate.title, merged_text) if merged_text != line.text.strip() else sim_single
            sim = max(sim_single, sim_merged)
            used_text = merged_text if sim_merged > sim_single else line.text.strip()

            scale = line.font_size / body_fs
            size_score = min(1.0, max(0.0, (scale - 0.95) / 0.65))
            bold_score = 0.25 if line.is_bold else 0.0
            top_score = 0.20 if line.bbox.y0 <= 0.45 else 0.05
            short_score = 0.15 if len(line.text.strip()) <= 100 else 0.0
            heading_strength = min(1.0, 0.45 * size_score + bold_score + top_score + short_score)

            page_dist_penalty = 0.25 * abs(p - target_p)
            combined = 0.65 * sim + 0.35 * heading_strength - page_dist_penalty

            if combined > best_score:
                best_score = combined
                strong_styling = scale >= 1.15 or line.is_bold
                near_exact_title = sim >= max(min_title_sim, 0.80)
                is_ver = sim >= min_title_sim and (strong_styling or near_exact_title)
                best = VerificationMatch(
                    is_verified=is_ver,
                    verified_page_index=p,
                    matched_line_id=line.line_id if is_ver else None,
                    matched_y=max(0.0, min(1.0, line.bbox.y0)) if is_ver else 0.0,
                    matched_text=used_text if is_ver else None,
                    title_sim=round(sim, 4),
                    heading_strength=round(heading_strength, 4),
                )

    if best is None:
        return VerificationMatch(
            is_verified=False,
            verified_page_index=target_p,
            matched_line_id=None,
            matched_y=0.0,
            matched_text=None,
            title_sim=0.0,
            heading_strength=0.0,
        )
    return best


def _invalidate_duplicate_verified_lines(
    candidates: List[Candidate],
    verifications: Dict[str, VerificationMatch],
) -> None:
    """Reject ambiguous source entries that all claim the same physical line."""
    candidates_by_line: Dict[str, List[str]] = {}
    for candidate in candidates:
        match = verifications.get(candidate.candidate_id)
        if match is not None and match.is_verified and match.matched_line_id is not None:
            candidates_by_line.setdefault(match.matched_line_id, []).append(candidate.candidate_id)

    for candidate_ids in candidates_by_line.values():
        if len(candidate_ids) < 2:
            continue
        for candidate_id in candidate_ids:
            match = verifications[candidate_id]
            verifications[candidate_id] = match.model_copy(
                update={
                    "is_verified": False,
                    "matched_line_id": None,
                    "matched_y": 0.0,
                    "matched_text": None,
                }
            )


class CascadeOutput(BaseModel):
    doc_model: DocModel
    header_footer_result: HeaderFooterResult
    page_map: PageMapResult
    bookmarks: List[Candidate] = Field(default_factory=list)
    printed_toc: List[Candidate] = Field(default_factory=list)
    typography: List[Candidate] = Field(default_factory=list)
    page_shape: Optional[PageShapeModel] = None
    sequence_analysis: Optional[SequenceAnalysisResult] = None
    toc_page_indices: List[int] = Field(default_factory=list)
    primary_source: str = "none"
    escalated_global: bool = False
    signals_used: List[SignalSource] = Field(default_factory=list)
    verifications: Dict[str, VerificationMatch] = Field(default_factory=dict)
    document_title: str = "Untitled Document"
    ocr_line_confidences: Dict[str, float] = Field(default_factory=dict)


def _compute_sha256(pdf_source: Union[str, Path, bytes]) -> str:
    h = hashlib.sha256()
    if isinstance(pdf_source, bytes):
        h.update(pdf_source)
    else:
        with open(pdf_source, "rb") as f:
            for chunk in iter(lambda: f.read(65536), b""):
                h.update(chunk)
    return h.hexdigest()


def _extract_doc_title(doc: Optional[Any], doc_model: DocModel, pdf_source: Any) -> str:
    if doc is not None:
        try:
            if hasattr(doc, "get_metadata_dict"):
                meta = doc.get_metadata_dict() or {}
                t = (meta.get("Title") or meta.get("title") or "").strip()
                if t and len(t) >= 2:
                    return t
            elif hasattr(doc, "metadata"):
                meta = doc.metadata or {}
                t = (meta.get("title") or "").strip()
                if t and len(t) >= 2:
                    return t
        except Exception:
            pass
    if hasattr(doc_model, "metadata") and doc_model.metadata:
        t = (doc_model.metadata.get("Title") or doc_model.metadata.get("title") or "").strip()
        if t and len(t) >= 2:
            return t
    if doc_model.pages:
        first_lines = get_body_lines(doc_model.pages[0])
        if first_lines:
            largest = max(first_lines[:10], key=lambda ln: ln.font_size)
            if largest.text.strip():
                return largest.text.strip()[:200]
    if isinstance(pdf_source, (str, Path)):
        stem = Path(pdf_source).stem.strip()
        if stem:
            return stem
    return "Untitled Document"


def _is_suspect_bookmarks(bookmarks: List[Candidate]) -> bool:
    if not bookmarks:
        return True
    for c in bookmarks:
        for ev in c.signals:
            d = ev.details or {}
            if d.get("all_same_page") or d.get("dest_out_of_range"):
                return True
        if c.confidence < 0.50:
            return True
    return False


def _extract_toc_page_indices(toc_candidates: List[Candidate], doc_model: DocModel) -> Set[int]:
    toc_pages: Set[int] = set()
    for c in toc_candidates:
        for ev in c.signals:
            d = ev.details or {}
            if "toc_page_index" in d:
                try:
                    toc_pages.add(int(d["toc_page_index"]))
                except (TypeError, ValueError):
                    pass
    # Also mark pages whose opening heading matches multilingual toc_keywords.json
    toc_phrases = load_toc_heading_phrases()
    for page in doc_model.pages[: min(20, doc_model.total_pages)]:
        for ln in get_body_lines(page)[:4]:
            norm = normalize_heading_text(ln.text, strip_prefix=False)
            if norm in toc_phrases:
                toc_pages.add(page.page_index)
                break
    return toc_pages


def run_verification_cascade(
    pdf_source: Union[str, Path, bytes, Any],
    config: Optional[Dict[str, Any]] = None,
    force_global: bool = False,
    doc_model: Optional[DocModel] = None,
    header_footer_result: Optional[HeaderFooterResult] = None,
    page_map: Optional[PageMapResult] = None,
    bookmarks: Optional[List[Candidate]] = None,
    printed_toc: Optional[List[Candidate]] = None,
    typography: Optional[List[Candidate]] = None,
    page_shape: Optional[PageShapeModel] = None,
    sequence_analysis: Optional[SequenceAnalysisResult] = None,
) -> CascadeOutput:
    """
    Executes the verification-first cascade in a single PDF open pass:
    1. Parse DocModel + extract bookmarks from one pypdfium2 Document handle.
    2. Build HeaderFooterResult and PageMapResult (0 extra opens).
    3. Verify bookmarks against physical page text. If verified cleanly, skip global typography.
    4. Otherwise extract printed TOC and verify entries against physical pages.
    5. Escalate to global typography + page_shape + sequence signals when verification fails,
       no cheap structure exists, or force_global=True.
    """
    cfg = config if config is not None else load_reconciliation_config()
    max_lines_per_page = int(cfg.get("hardening_limits", {}).get("max_lines_per_page", 2000))
    cascade_cfg = cfg.get("cascade", {})
    page_window = int(cascade_cfg.get("verify_page_window", 1))
    min_sim = float(cascade_cfg.get("min_title_similarity_verify", 0.55))
    min_bm_rate = float(cascade_cfg.get("min_bookmark_verify_rate", 0.85))
    min_toc_rate = float(cascade_cfg.get("min_toc_verify_rate", 0.85))

    signals_used: List[SignalSource] = []
    doc_title = "Untitled Document"

    # Single PDF open pass
    if doc_model is None or bookmarks is None:
        if hasattr(pdf_source, "get_metadata_dict") or hasattr(pdf_source, "get_page_label"):
            doc = pdf_source
            if doc_model is None:
                doc_model = DocModel._build_from_open_doc(
                    doc, sha256="0" * 64, max_lines_per_page=max_lines_per_page
                )
            if bookmarks is None:
                bookmarks = extract_bookmarks(doc_model.raw_toc or [], total_pages=doc_model.total_pages)
            doc_title = _extract_doc_title(doc, doc_model, pdf_source)
        else:
            sha = _compute_sha256(pdf_source)
            if doc_model is None:
                doc_model = DocModel.from_pdf(
                    pdf_source, sha256=sha, max_lines_per_page=max_lines_per_page
                )
            if bookmarks is None:
                bookmarks = extract_bookmarks(doc_model.raw_toc or [], total_pages=doc_model.total_pages)
            doc_title = _extract_doc_title(None, doc_model, pdf_source)
    else:
        doc_title = _extract_doc_title(None, doc_model, pdf_source)

    # Scanned PDF OCR handling (opt-in behind CHAPTER_ENGINE_OCR_ENABLED or config)
    ocr_enabled = (
        os.environ.get("CHAPTER_ENGINE_OCR_ENABLED", "").lower() in ("true", "1", "yes")
        or cfg.get("ocr", {}).get("enabled", False)
    )
    ocr_line_confidences: Dict[str, float] = {}
    if ocr_enabled and doc_model is not None:
        from chapter_engine.ocr import (
            RapidOcrEngine,
            build_doc_model_with_ocr,
            detect_scanned_pages,
        )
        min_ratio = float(cfg.get("ocr", {}).get("min_needs_ocr_ratio", 0.50))
        scan_res = detect_scanned_pages(doc_model, min_needs_ocr_ratio=min_ratio)
        if scan_res.is_scanned and scan_res.scanned_page_indices:
            dpi = int(cfg.get("ocr", {}).get("dpi", 72))
            max_ocr = int(cfg.get("ocr", {}).get("max_ocr_pages", 500))
            ocr_engine = RapidOcrEngine(dpi=dpi)
            ocr_pages = {}
            for p_idx in scan_res.scanned_page_indices[:max_ocr]:
                ocr_pages[p_idx] = ocr_engine.ocr_page(pdf_source, p_idx)
            doc_model, _, ocr_line_confidences = build_doc_model_with_ocr(doc_model, ocr_pages)

    assert doc_model is not None
    bookmarks = bookmarks or []

    if header_footer_result is None:
        header_footer_result = HeaderFooterModel.analyze(doc_model)
    if page_map is None:
        page_map = PageMapModel.build(doc_model, header_footer_result)

    verifications: Dict[str, VerificationMatch] = {}
    primary_source = "none"
    escalated_global = False
    toc_pages: Set[int] = set()

    # Cheap Check 1: Bookmarks verification
    bm_verified_count = 0
    if bookmarks:
        signals_used.append("outline_bookmark")
        for c in bookmarks:
            vm = verify_candidate_at_target_page(c, doc_model, page_window=page_window, min_title_sim=min_sim)
            verifications[c.candidate_id] = vm
        _invalidate_duplicate_verified_lines(bookmarks, verifications)
        bm_verified_count = sum(
            1 for c in bookmarks if verifications[c.candidate_id].is_verified
        )

    bm_verify_rate = (bm_verified_count / len(bookmarks)) if bookmarks else 0.0
    bm_clean = (
        len(bookmarks) >= 2
        and not _is_suspect_bookmarks(bookmarks)
        and bm_verify_rate >= min_bm_rate
    )

    if bm_clean and not force_global:
        primary_source = "bookmarks"
        return CascadeOutput(
            doc_model=doc_model,
            header_footer_result=header_footer_result,
            page_map=page_map,
            bookmarks=bookmarks,
            printed_toc=[],
            typography=[],
            page_shape=None,
            sequence_analysis=analyze_sequences(bookmarks),
            toc_page_indices=[],
            primary_source=primary_source,
            escalated_global=False,
            signals_used=signals_used,
            verifications=verifications,
            document_title=doc_title,
            ocr_line_confidences=ocr_line_confidences,
        )

    # Cheap Check 2: Printed TOC
    if printed_toc is None:
        printed_toc = extract_printed_toc(doc_model, page_map)
    printed_toc = printed_toc or []
    toc_pages = _extract_toc_page_indices(printed_toc, doc_model)

    chapter_toc = [c for c in printed_toc if c.detected_level != 99]
    toc_verified_count = 0
    if chapter_toc:
        signals_used.append("printed_toc")
        for c in chapter_toc:
            vm = verify_candidate_at_target_page(
                c,
                doc_model,
                page_window=page_window,
                min_title_sim=min_sim,
                exclude_pages=toc_pages,
            )
            verifications[c.candidate_id] = vm
        _invalidate_duplicate_verified_lines(chapter_toc, verifications)
        toc_verified_count = sum(
            1 for c in chapter_toc if verifications[c.candidate_id].is_verified
        )

    toc_verify_rate = (toc_verified_count / len(chapter_toc)) if chapter_toc else 0.0
    toc_clean = len(chapter_toc) >= 2 and toc_verify_rate >= min_toc_rate

    if toc_clean and not force_global and not bm_clean:
        primary_source = "printed_toc"
        all_for_seq = list(chapter_toc) + list(bookmarks)
        return CascadeOutput(
            doc_model=doc_model,
            header_footer_result=header_footer_result,
            page_map=page_map,
            bookmarks=bookmarks,
            printed_toc=printed_toc,
            typography=[],
            page_shape=analyze_page_shape(doc_model, header_footer_result),
            sequence_analysis=analyze_sequences(all_for_seq),
            toc_page_indices=sorted(toc_pages),
            primary_source=primary_source,
            escalated_global=False,
            signals_used=signals_used,
            verifications=verifications,
            document_title=doc_title,
            ocr_line_confidences=ocr_line_confidences,
        )

    # Escalate to global signals: typography + page_shape + sequence
    escalated_global = True
    if typography is None:
        typography = extract_typography_candidates(doc_model, header_footer_result)
    typography = typography or []
    if typography and "typography_heading" not in signals_used:
        signals_used.append("typography_heading")

    if page_shape is None:
        page_shape = analyze_page_shape(doc_model, header_footer_result)
    if "visual_layout" not in signals_used:
        signals_used.append("visual_layout")

    all_cands = list(typography) + list(chapter_toc) + list(bookmarks)
    if sequence_analysis is None:
        sequence_analysis = analyze_sequences(all_cands)
    if typography:
        typography = augment_candidates_with_sequence_evidence(typography, sequence_analysis)
        if any(any(ev.signal == "regex_pattern" for ev in c.signals) for c in typography):
            if "regex_pattern" not in signals_used:
                signals_used.append("regex_pattern")

    # Decide primary source among available signals
    if bm_clean:
        primary_source = "bookmarks"
    elif len(chapter_toc) >= 2:
        primary_source = "printed_toc"
    elif len(bookmarks) >= 2 and not _is_suspect_bookmarks(bookmarks):
        primary_source = "bookmarks"
    elif typography:
        primary_source = "typography"
    elif bookmarks:
        primary_source = "bookmarks"
    elif chapter_toc:
        primary_source = "printed_toc"
    else:
        primary_source = "none"

    return CascadeOutput(
        doc_model=doc_model,
        header_footer_result=header_footer_result,
        page_map=page_map,
        bookmarks=bookmarks,
        printed_toc=printed_toc,
        typography=typography,
        page_shape=page_shape,
        sequence_analysis=sequence_analysis,
        toc_page_indices=sorted(toc_pages),
        primary_source=primary_source,
        escalated_global=escalated_global,
        signals_used=signals_used,
        verifications=verifications,
        document_title=doc_title,
        ocr_line_confidences=ocr_line_confidences,
    )
