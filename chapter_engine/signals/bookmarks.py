"""
chapter_engine.signals.bookmarks

Deterministic signal extracting heading candidates from PDF embedded outline / bookmarks.
Uses PDF outline / bookmark APIs:
- pypdfium2: doc.get_toc() returning [[lvl, title, page_1based], ...]

Invariants:
- Emits Candidate and Evidence objects conforming to python/src/chapter_schemas.py.
- Validates destination pages (in range [0, total_pages - 1], non-decreasing).
- Flags suspicious patterns as named features in Evidence.details:
  * all_same_page
  * level_jumps
  * untitled_entries
  * dest_out_of_range
  * duplicate_titles
  * non_monotonic
- Zero network or LLM imports.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

import pypdfium2 as pdfium

try:
    from python.src.chapter_schemas import Candidate, Evidence
except ImportError:
    from chapter_schemas import Candidate, Evidence

CONFIG_PATH = Path(__file__).parent.parent / "config" / "signals.json"


def _load_bookmark_config() -> Dict[str, float]:
    """Loads confidence parameters and penalties for outline signals."""
    defaults = {
        "base_confidence": 0.95,
        "penalty_all_same_page": 0.85,
        "penalty_dest_out_of_range": 0.80,
        "penalty_level_jump": 0.15,
        "penalty_duplicate_title": 0.10,
        "penalty_untitled": 0.20,
        "penalty_non_monotonic": 0.20,
    }
    if CONFIG_PATH.exists():
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data.get("bookmarks", defaults)
        except Exception:
            return defaults
    return defaults


def extract_bookmarks(
    doc_or_source: Union[Any, str, Path, bytes, List[Any]],
    total_pages: Optional[int] = None,
) -> List[Candidate]:
    """
    Extracts heading candidates from the PDF outline / bookmark tree.

    Args:
        doc_or_source: Open Document instance, file path/bytes, or raw TOC list.
        total_pages: Total physical pages in document (required if raw TOC list provided).

    Returns:
        List of Candidate objects, each containing an Evidence record with signal='outline_bookmark'.
    """
    cfg = _load_bookmark_config()
    raw_toc: List[Any] = []
    doc_to_close: Optional[Any] = None

    if isinstance(doc_or_source, list):
        raw_toc = doc_or_source
        if total_pages is None:
            raise ValueError("total_pages must be specified when passing raw_toc list")
    elif hasattr(doc_or_source, "get_toc"):
        doc = doc_or_source
        if total_pages is None:
            total_pages = len(doc)
        try:
            if hasattr(doc, "get_metadata_dict") or hasattr(doc, "get_page_label"):
                raw_toc = []
                for b in doc.get_toc():
                    dest = b.get_dest()
                    target_idx = dest.get_index() if dest else 0
                    raw_toc.append([int(b.level) + 1, b.get_title() or "", target_idx + 1])
            else:
                raw_toc = doc.get_toc(simple=False)
        except Exception:
            try:
                raw_toc = doc.get_toc()
            except Exception:
                raw_toc = []
    elif isinstance(doc_or_source, (str, Path, bytes)):
        if isinstance(doc_or_source, (str, Path)):
            doc = pdfium.PdfDocument(str(doc_or_source))
        else:
            doc = pdfium.PdfDocument(doc_or_source)
        doc_to_close = doc
        if total_pages is None:
            total_pages = len(doc)
        try:
            raw_toc = []
            for b in doc.get_toc():
                dest = b.get_dest()
                target_idx = dest.get_index() if dest else 0
                raw_toc.append([int(b.level) + 1, b.get_title() or "", target_idx + 1])
        except Exception:
            raw_toc = []
    else:
        raise TypeError(f"Unsupported doc_or_source type: {type(doc_or_source)}")

    try:
        if not raw_toc:
            return []

        assert total_pages is not None
        return _build_candidates_from_toc(raw_toc, total_pages, cfg)
    finally:
        if doc_to_close is not None:
            doc_to_close.close()


def _build_candidates_from_toc(
    raw_toc: List[Any],
    total_pages: int,
    cfg: Dict[str, float],
) -> List[Candidate]:
    """
    Validates TOC entries and compiles Candidate models with anomaly flags.
    """
    parsed_entries: List[Dict[str, Any]] = []
    title_counts: Dict[str, int] = {}
    target_pages: List[int] = []

    # First pass: parse basic fields and check global patterns
    for item in raw_toc:
        if not isinstance(item, (list, tuple)) or len(item) < 3:
            continue
        try:
            lvl = int(item[0])
            raw_title = str(item[1])
            page_1based = int(item[2])
        except (ValueError, TypeError):
            continue

        clean_title = raw_title.strip()
        norm_title = clean_title.lower()
        title_counts[norm_title] = title_counts.get(norm_title, 0) + 1

        dest_dict: Optional[Dict[str, Any]] = None
        target_y: Optional[float] = None
        if len(item) >= 4 and isinstance(item[3], dict):
            dest_dict = item[3]
            # Try to read destination y coordinate if present
            to_pt = dest_dict.get("to")
            if to_pt is not None:
                try:
                    # Destination coordinate can have .y attribute or tuple index
                    py = float(to_pt.y if hasattr(to_pt, "y") else to_pt[1])
                    # We normalize assuming standard 792pt page height if page height not available,
                    # or clamp to [0.0, 1.0] if already fractional
                    if 0.0 <= py <= 1.0:
                        target_y = round(py, 6)
                    elif py > 1.0:
                        target_y = round(min(1.0, max(0.0, py / 792.0)), 6)
                except Exception:
                    target_y = None

        # Convert 1-based page to 0-based page_index
        p_idx = page_1based - 1
        target_pages.append(p_idx)

        parsed_entries.append({
            "level": lvl,
            "raw_title": raw_title,
            "title": clean_title if clean_title else "[Untitled]",
            "page_1based": page_1based,
            "page_index": p_idx,
            "dest_dict": dest_dict,
            "target_y": target_y if target_y is not None else 0.0,
        })

    if not parsed_entries:
        return []

    # Document-level anomaly checks
    all_same_page = len(parsed_entries) > 1 and len(set(target_pages)) == 1

    candidates: List[Candidate] = []
    prev_level = 1
    prev_page = -1

    for idx, entry in enumerate(parsed_entries):
        lvl = entry["level"]
        p_idx = entry["page_index"]
        clean_title = entry["title"]
        norm_title = clean_title.lower()

        entry_anomalies: List[str] = []

        # 1. Page range check
        dest_out_of_range = (p_idx < 0) or (p_idx >= total_pages)
        if dest_out_of_range:
            entry_anomalies.append("dest_out_of_range")
            clamped_page = max(0, min(total_pages - 1, p_idx))
        else:
            clamped_page = p_idx

        # 2. Monotonicity check
        is_non_monotonic = (p_idx < prev_page) if prev_page >= 0 else False
        if is_non_monotonic:
            entry_anomalies.append("non_monotonic")

        # 3. Level jump check (e.g. 1 -> 3)
        level_jump = (lvl - prev_level > 1) if idx > 0 else (lvl > 1)
        if level_jump:
            entry_anomalies.append("level_jump")

        # 4. Untitled check
        is_untitled = (entry["raw_title"].strip() == "")
        if is_untitled:
            entry_anomalies.append("untitled_entry")

        # 5. Duplicate title check
        is_duplicate = title_counts.get(norm_title, 0) > 1
        if is_duplicate:
            entry_anomalies.append("duplicate_title")

        # 6. All same page check
        if all_same_page:
            entry_anomalies.append("all_same_page")

        # Calculate confidence with penalties
        conf = cfg.get("base_confidence", 0.95)
        if all_same_page:
            conf -= cfg.get("penalty_all_same_page", 0.85)
        if dest_out_of_range:
            conf -= cfg.get("penalty_dest_out_of_range", 0.80)
        if is_non_monotonic:
            conf -= cfg.get("penalty_non_monotonic", 0.20)
        if level_jump:
            conf -= cfg.get("penalty_level_jump", 0.15)
        if is_untitled:
            conf -= cfg.get("penalty_untitled", 0.20)
        if is_duplicate:
            conf -= cfg.get("penalty_duplicate_title", 0.10)

        conf = max(0.05, min(0.99, round(conf, 4)))

        evidence_details = {
            "candidate_kind": "chapter" if lvl <= 2 else "section",
            "outline_level": lvl,
            "page_1based": entry["page_1based"],
            "anomalies": entry_anomalies,
            "all_same_page": all_same_page,
            "dest_out_of_range": dest_out_of_range,
            "is_non_monotonic": is_non_monotonic,
            "level_jump": level_jump,
            "is_untitled": is_untitled,
            "is_duplicate_title": is_duplicate,
        }

        evidence = Evidence(
            signal="outline_bookmark",
            raw_text=entry["raw_title"],
            page_index=clamped_page,
            y=entry["target_y"],
            confidence=conf,
            details=evidence_details,
        )

        candidate = Candidate(
            candidate_id=f"bookmark_{idx}",
            title=clean_title,
            raw_heading=entry["raw_title"],
            candidate_page_index=clamped_page,
            y=entry["target_y"],
            detected_level=lvl,
            signals=[evidence],
            confidence=conf,
        )

        candidates.append(candidate)
        prev_level = lvl
        prev_page = p_idx

    return candidates
