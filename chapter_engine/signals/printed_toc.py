"""
chapter_engine.signals.printed_toc

Deterministic signal extracting heading candidates from printed Table of Contents pages.
Operates on the DocModel and PageMapModel without reopening the PDF.

Invariants:
- Structural detection of TOC pages (many lines ending in numbers/roman numerals,
  dot leaders, right-aligned number clustering), independent of English keywords.
- Multilingual keywords boost scores but are never strictly required.
- Handles multi-page TOCs, wrapped multi-line titles, indentation levels.
- Disambiguates List of Figures and List of Tables: emits them as distinct Candidate kinds,
  never as chapter candidates.
- Resolves physical page candidates using PageMapModel, reporting per-entry offsets
  and consistency scores.
- Emits Candidate and Evidence objects conforming to python/src/chapter_schemas.py.
- Zero network or LLM imports.
"""

from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple, Union

from chapter_engine.doc_model import DocModel, EngineLine, EnginePage
from chapter_engine.page_map import PageMapModel, PageMapResult, roman_to_int

try:
    from python.src.chapter_schemas import Candidate, Evidence
except ImportError:
    from chapter_schemas import Candidate, Evidence

CONFIG_DIR = Path(__file__).parent.parent / "config"
KEYWORDS_PATH = CONFIG_DIR / "toc_keywords.json"
SIGNALS_PATH = CONFIG_DIR / "signals.json"

# Regex patterns for TOC entries
DOT_LEADER_PATTERN = re.compile(r"(\.{2,}|(?:\.\s*){3,}|_{3,}|-{3,})")
# Trailing page numbers must be separated from text by whitespace or dot leaders/dashes/underscores (rejects decimal fractions like 1.0 or 1.1)
TRAILING_NUM_PATTERN = re.compile(r"(?:(?:\s+[\._\-]*)|(?:\.{2,})|(?:_{2,})|(?:-{2,}))\s*(?:p\.?\s*)?([0-9]+|[a-zA-Z]+)\s*$")

# Strict canonical Roman numeral patterns (single case, non-empty)
CANONICAL_ROMAN_LOWER = re.compile(r"^m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$")
CANONICAL_ROMAN_UPPER = re.compile(r"^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$")


def is_canonical_roman(s: str) -> bool:
    """Checks whether s is a valid non-empty canonical Roman numeral in single case."""
    if not s:
        return False
    if s.islower():
        return bool(CANONICAL_ROMAN_LOWER.match(s))
    elif s.isupper():
        return bool(CANONICAL_ROMAN_UPPER.match(s))
    return False


def _validate_page_label(token: str, total_pages: int) -> Tuple[Optional[str], Optional[str]]:
    """
    Validates a trailing page label token.
    Must be either:
    1. Arabic digits (positive integer <= total_pages + 100)
    2. Canonical Roman numeral (single case), value 1 <= val <= total_pages.
    Returns (page_str, style) or (None, None).
    """
    token_clean = token.strip()
    if not token_clean:
        return None, None

    if token_clean.isdigit():
        val = int(token_clean)
        if 1 <= val <= total_pages + 100:
            return token_clean, "arabic"
        return None, None

    if is_canonical_roman(token_clean):
        val = roman_to_int(token_clean)
        if val is not None and 1 <= val <= max(total_pages + 50, 100):
            return token_clean, "roman"

    return None, None


def _filter_target_heading_lines(
    candidate_lines: List[Tuple[EngineLine, int]],
    own_toc_page: int,
) -> Tuple[List[Tuple[EngineLine, int]], int]:
    """
    Self-match guard filter: drops candidate evidence lines that reside on candidate's own TOC page.
    Returns (filtered_lines, excluded_own_page_count).
    """
    filtered = [(line, p) for line, p in candidate_lines if p != own_toc_page]
    excluded = len(candidate_lines) - len(filtered)
    return filtered, excluded


def _load_keywords() -> Dict[str, Any]:
    """Loads multilingual TOC and figure/table keyword lists."""
    defaults = {
        "toc_headings": {
            "en": ["contents", "table of contents", "toc"],
            "fr": ["table des matières", "table des matieres", "sommaire"],
            "de": ["inhalt", "inhaltsverzeichnis"],
            "es": ["índice", "indice", "tabla de contenido", "sumario"],
            "it": ["sommario", "indice"],
            "pt": ["sumário", "sumario", "índice", "indice"],
            "ru": ["содержание", "оглавление"],
            "zh": ["目录", "目錄", "目次"],
            "ja": ["目次", "もくじ"],
            "ko": ["목차", "차례"],
        },
        "list_of_figures_headings": {
            "en": ["list of figures", "figures", "illustrations"],
            "fr": ["table des figures", "table des illustrations", "liste des figures"],
            "de": ["abbildungsverzeichnis", "abbildungen"],
            "es": ["lista de figuras", "figuras", "ilustraciones"],
        },
        "list_of_tables_headings": {
            "en": ["list of tables", "tables"],
            "fr": ["table des tableaux", "liste des tableaux"],
            "de": ["tabellenverzeichnis", "tabellen"],
            "es": ["lista de tablas", "tablas"],
        },
        "figure_entry_prefixes": [
            "figure", "fig.", "fig", "abbildung", "abb.", "abb", "illustration", "ill.", "рисунок", "рис.", "图", "図"
        ],
        "table_entry_prefixes": [
            "table", "tab.", "tab", "tabelle", "tabella", "таблица", "табл.", "表"
        ],
    }
    if KEYWORDS_PATH.exists():
        try:
            with open(KEYWORDS_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return defaults
    return defaults


def _load_signals_config() -> Dict[str, Any]:
    """Loads confidence parameters and weights for printed TOC signals."""
    defaults = {
        "base_confidence": 0.85,
        "keyword_boost": 0.10,
        "dot_leader_boost": 0.05,
        "right_alignment_boost": 0.05,
        "offset_consistent_boost": 0.05,
        "min_toc_page_score": 0.35,
        "min_entry_lines_per_page": 2,
    }
    if SIGNALS_PATH.exists():
        try:
            with open(SIGNALS_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data.get("printed_toc", defaults)
        except Exception:
            return defaults
    return defaults


class ParsedTocLine:
    """Represents a single parsed line from a TOC page."""
    def __init__(
        self,
        line: EngineLine,
        page_index: int,
        raw_text: str,
        title: str,
        page_str: Optional[str],
        has_dot_leaders: bool,
        is_continuation: bool = False,
        page_style: Optional[str] = None,
    ):
        self.line = line
        self.page_index = page_index
        self.raw_text = raw_text
        self.title = title
        self.page_str = page_str
        self.has_dot_leaders = has_dot_leaders
        self.is_continuation = is_continuation
        self.page_style = page_style


def extract_printed_toc(
    doc_model: DocModel,
    page_map: Optional[PageMapResult] = None,
) -> List[Candidate]:
    """
    Extracts heading candidates from printed Table of Contents pages in the DocModel.

    Args:
        doc_model: Extracted DocModel of the document.
        page_map: Optional precomputed PageMapResult. If None, builds a fallback page map.

    Returns:
        List of Candidate objects, each containing an Evidence record with signal='printed_toc'.
    """
    if len(doc_model.pages) == 0:
        return []

    if page_map is None:
        from chapter_engine.headers_footers import HeaderFooterModel
        hf_res = HeaderFooterModel.analyze(doc_model)
        page_map = PageMapModel.build(doc_model, hf_res)

    keywords = _load_keywords()
    cfg = _load_signals_config()

    # Step 1: Detect TOC pages across the document
    toc_pages_info = _detect_toc_pages(doc_model, keywords, cfg)
    if not toc_pages_info:
        return []

    # Step 2: Parse TOC entries across detected pages
    candidates: List[Candidate] = []
    candidate_counter = 0

    for toc_info in toc_pages_info:
        page_idx = toc_info["page_index"]
        page = doc_model.pages[page_idx]
        is_figure_list = toc_info["is_figure_list"]
        is_table_list = toc_info["is_table_list"]

        parsed_entries = _parse_page_entries(
            page, keywords, is_figure_list, is_table_list, total_pages=doc_model.total_pages
        )

        # Compute per-column base x0 (indent measured from entry's own column margin)
        col_base_x0: Dict[int, float] = {}
        for entry in parsed_entries:
            c_idx = entry.get("column_index", 0)
            if c_idx not in col_base_x0 or entry["x0"] < col_base_x0[c_idx]:
                col_base_x0[c_idx] = entry["x0"]

        for entry in parsed_entries:
            title = entry["title"]
            page_str = entry["page_str"]
            raw_text = entry["raw_text"]
            x0 = entry["x0"]
            c_idx = entry.get("column_index", 0)
            has_leaders = entry["has_leaders"]
            kind = entry["kind"]

            # Structural level determination from indentation relative to own column base margin
            base_x0 = col_base_x0.get(c_idx, toc_info.get("min_entry_x0", 0.10))
            indent_delta = max(0.0, x0 - base_x0)
            if indent_delta >= 0.06:
                detected_level = 3
            elif indent_delta >= 0.03:
                detected_level = 2
            else:
                detected_level = 1

            if kind in ("list_of_figures", "list_of_tables"):
                detected_level = 99  # Distinct non-chapter level

            # Resolve physical page candidate using page map
            resolved_page, offset, offset_consistency, res_method = _resolve_physical_page(
                page_str=page_str,
                page_map=page_map,
                doc_model=doc_model,
                toc_page_index=page_idx,
            )

            # Search target page for matching heading line to get refined y and font_size, enforcing self-match guard
            target_y, target_font_size, line_id, excluded_self_count, self_matched = _find_target_heading_geometry(
                doc_model=doc_model,
                page_index=resolved_page,
                title=title,
                own_toc_page=page_idx,
            )

            # Compute confidence score
            conf = cfg.get("base_confidence", 0.85)
            if toc_info.get("keyword_matched"):
                conf += cfg.get("keyword_boost", 0.10)
            if has_leaders:
                conf += cfg.get("dot_leader_boost", 0.05)
            if toc_info.get("has_right_alignment"):
                conf += cfg.get("right_alignment_boost", 0.05)
            if offset_consistency >= 0.80:
                conf += cfg.get("offset_consistent_boost", 0.05)
            elif offset_consistency < 0.20:
                conf -= 0.15

            conf = max(0.10, min(0.99, round(conf, 4)))

            evidence_details = {
                "candidate_kind": kind,
                "toc_page_index": page_idx,
                "printed_page_label": page_str,
                "resolved_page_index": resolved_page,
                "offset": offset,
                "offset_consistency": offset_consistency,
                "resolution_method": res_method,
                "has_dot_leaders": has_leaders,
                "indentation_x0": round(x0, 4),
                "column_index": c_idx,
                "matched_heading_line_id": line_id,
                "self_page_matches_excluded": excluded_self_count,
                "self_matched": self_matched,
            }

            evidence = Evidence(
                signal="printed_toc",
                raw_text=raw_text,
                page_index=resolved_page,
                y=target_y,
                font_size=target_font_size,
                confidence=conf,
                details=evidence_details,
            )

            candidate = Candidate(
                candidate_id=f"toc_entry_{candidate_counter}",
                title=title,
                raw_heading=raw_text,
                candidate_page_index=resolved_page,
                y=target_y,
                detected_level=detected_level,
                font_size=target_font_size,
                signals=[evidence],
                confidence=conf,
            )

            candidates.append(candidate)
            candidate_counter += 1

    return candidates


def _detect_toc_pages(
    doc_model: DocModel,
    keywords: Dict[str, Any],
    cfg: Dict[str, Any],
) -> List[Dict[str, Any]]:
    """
    Identifies TOC pages through layout structure and optional keyword boosts.
    """
    all_toc_headings: Set[str] = set()
    for lang_kws in keywords.get("toc_headings", {}).values():
        all_toc_headings.update(kw.lower() for kw in lang_kws)

    all_fig_headings: Set[str] = set()
    for lang_kws in keywords.get("list_of_figures_headings", {}).values():
        all_fig_headings.update(kw.lower() for kw in lang_kws)

    all_tab_headings: Set[str] = set()
    for lang_kws in keywords.get("list_of_tables_headings", {}).values():
        all_tab_headings.update(kw.lower() for kw in lang_kws)

    min_score = cfg.get("min_toc_page_score", 0.35)
    min_entries = cfg.get("min_entry_lines_per_page", 2)

    detected_pages: List[Dict[str, Any]] = []

    # Search first 25% of pages or first 20 pages (TOCs always occur near front matter)
    search_limit = min(len(doc_model.pages), max(8, len(doc_model.pages) // 3))

    for p_idx in range(search_limit):
        page = doc_model.pages[p_idx]
        lines = page.lines
        if len(lines) < 2:
            continue

        keyword_matched = False
        is_figure_list = False
        is_table_list = False

        # Check top lines for headings
        for line in lines[:4]:
            t_lower = line.text.strip().lower()
            if any(kw == t_lower or t_lower.startswith(kw + " ") or t_lower.endswith(" " + kw) for kw in all_fig_headings):
                is_figure_list = True
                keyword_matched = True
                break
            if any(kw == t_lower or t_lower.startswith(kw + " ") or t_lower.endswith(" " + kw) for kw in all_tab_headings):
                is_table_list = True
                keyword_matched = True
                break
            if any(kw == t_lower or t_lower.startswith(kw + " ") or t_lower.endswith(" " + kw) for kw in all_toc_headings):
                keyword_matched = True
                break

        # Structural metric computation
        trailing_number_lines = 0
        dot_leader_lines = 0
        number_x1_coords: List[float] = []
        entry_x0_coords: List[float] = []

        for line in lines:
            txt = line.text.strip()
            # Exclude header/footer lines from TOC structural calculation
            if line.is_header or line.is_footer:
                continue

            has_leaders = bool(DOT_LEADER_PATTERN.search(txt))
            trailing_num = False
            num_match = TRAILING_NUM_PATTERN.search(txt)
            if num_match:
                lbl, _ = _validate_page_label(num_match.group(1), doc_model.total_pages)
                if lbl is not None:
                    trailing_num = True

            if has_leaders or trailing_num:
                trailing_number_lines += 1
                number_x1_coords.append(line.bbox.x1)
                entry_x0_coords.append(line.bbox.x0)
                if has_leaders:
                    dot_leader_lines += 1

        # Calculate alignment consistency of trailing numbers
        has_right_alignment = False
        if len(number_x1_coords) >= 2:
            avg_x1 = sum(number_x1_coords) / len(number_x1_coords)
            variance = sum((x - avg_x1) ** 2 for x in number_x1_coords) / len(number_x1_coords)
            std_dev = math.sqrt(variance)
            if avg_x1 >= 0.70 and std_dev <= 0.08:
                has_right_alignment = True

        # Compute composite TOC likelihood score
        score = 0.0
        if keyword_matched:
            score += 0.40
        if trailing_number_lines >= 3:
            score += min(0.40, trailing_number_lines * 0.08)
        elif trailing_number_lines >= min_entries:
            score += 0.20
        if dot_leader_lines >= 2:
            score += min(0.30, dot_leader_lines * 0.10)
        if has_right_alignment:
            score += 0.20

        # Multi-page continuation boost
        if detected_pages and (p_idx == detected_pages[-1]["page_index"] + 1):
            if trailing_number_lines >= min_entries:
                score += 0.30

        required_min_entries = 1 if (keyword_matched or dot_leader_lines >= 1) else min_entries
        if score >= min_score and trailing_number_lines >= required_min_entries:
            min_entry_x0 = min(entry_x0_coords) if entry_x0_coords else 0.10
            detected_pages.append({
                "page_index": p_idx,
                "score": round(score, 4),
                "keyword_matched": keyword_matched,
                "is_figure_list": is_figure_list,
                "is_table_list": is_table_list,
                "has_right_alignment": has_right_alignment,
                "min_entry_x0": min_entry_x0,
            })

    return detected_pages


def _parse_page_entries(
    page: EnginePage,
    keywords: Dict[str, Any],
    is_figure_list: bool,
    is_table_list: bool,
    total_pages: int = 1000,
) -> List[Dict[str, Any]]:
    """
    Parses individual TOC entries on a detected TOC page, handling wrapped titles.
    Enforces strict Roman numeral validation and style consistency (single roman -> arabic switch).
    """
    fig_prefixes = tuple(p.lower() for p in keywords.get("figure_entry_prefixes", []))
    tab_prefixes = tuple(p.lower() for p in keywords.get("table_entry_prefixes", []))

    all_known_headings: Set[str] = set()
    for lang_kws in keywords.get("toc_headings", {}).values():
        all_known_headings.update(kw.lower() for kw in lang_kws)
    for lang_kws in keywords.get("list_of_figures_headings", {}).values():
        all_known_headings.update(kw.lower() for kw in lang_kws)
    for lang_kws in keywords.get("list_of_tables_headings", {}).values():
        all_known_headings.update(kw.lower() for kw in lang_kws)

    parsed_lines: List[ParsedTocLine] = []

    for line in page.lines:
        if line.is_header or line.is_footer:
            continue
        txt = line.text.strip()
        if not txt:
            continue

        # Skip page title banners like "Table of Contents", "List of Figures"
        t_clean = txt.lower()
        if t_clean in all_known_headings or any(t_clean == kw for kw in all_known_headings):
            continue

        # Check if line contains dot leaders
        leader_match = DOT_LEADER_PATTERN.search(txt)
        if leader_match:
            title_part = txt[:leader_match.start()].strip()
            page_part = txt[leader_match.end():].strip()
            page_str, page_style = None, None
            num_match = TRAILING_NUM_PATTERN.search(page_part)
            if num_match:
                page_str, page_style = _validate_page_label(num_match.group(1), total_pages)
            elif page_part:
                page_str, page_style = _validate_page_label(page_part, total_pages)

            parsed_lines.append(
                ParsedTocLine(
                    line=line,
                    page_index=page.page_index,
                    raw_text=txt,
                    title=title_part,
                    page_str=page_str,
                    has_dot_leaders=True,
                    page_style=page_style,
                )
            )
        else:
            # Check trailing number
            num_match = TRAILING_NUM_PATTERN.search(txt)
            if num_match:
                cand_str, cand_style = _validate_page_label(num_match.group(1), total_pages)
                if cand_str is not None:
                    title_part = txt[:num_match.start()].strip()
                    parsed_lines.append(
                        ParsedTocLine(
                            line=line,
                            page_index=page.page_index,
                            raw_text=txt,
                            title=title_part,
                            page_str=cand_str,
                            has_dot_leaders=False,
                            page_style=cand_style,
                        )
                    )
                else:
                    # Trailing token was not a valid page number (e.g. English word), treat as continuation line
                    parsed_lines.append(
                        ParsedTocLine(
                            line=line,
                            page_index=page.page_index,
                            raw_text=txt,
                            title=txt,
                            page_str=None,
                            has_dot_leaders=False,
                            is_continuation=True,
                        )
                    )
            else:
                # Potential wrapped title line (no trailing number)
                parsed_lines.append(
                    ParsedTocLine(
                        line=line,
                        page_index=page.page_index,
                        raw_text=txt,
                        title=txt,
                        page_str=None,
                        has_dot_leaders=False,
                        is_continuation=True,
                    )
                )

    # Step 2: Merge wrapped multi-line titles & enforce style consistency
    merged_entries: List[Dict[str, Any]] = []
    seen_arabic = False
    i = 0
    while i < len(parsed_lines):
        cur = parsed_lines[i]

        if cur.page_str is not None:
            # Style consistency check: allow at most one roman -> arabic switch, drop subsequent roman numerals
            if cur.page_style == "roman" and seen_arabic:
                i += 1
                continue
            if cur.page_style == "arabic":
                seen_arabic = True

            # Line already has a page number
            if cur.title:
                kind = "chapter"
                t_lower = cur.title.lower()
                if is_figure_list or any(t_lower.startswith(p) for p in fig_prefixes):
                    kind = "list_of_figures"
                elif is_table_list or any(t_lower.startswith(p) for p in tab_prefixes):
                    kind = "list_of_tables"

                merged_entries.append({
                    "title": cur.title,
                    "page_str": cur.page_str,
                    "page_style": cur.page_style,
                    "raw_text": cur.raw_text,
                    "x0": cur.line.bbox.x0,
                    "column_index": cur.line.column_index,
                    "has_leaders": cur.has_dot_leaders,
                    "kind": kind,
                })
            i += 1
        else:
            # Current line has NO page number: check if next line completes it
            # Must be vertically adjacent (gap <= 0.04) and next line must have page_str
            if (
                i + 1 < len(parsed_lines)
                and parsed_lines[i + 1].page_str is not None
                and (parsed_lines[i + 1].line.bbox.y0 - cur.line.bbox.y1 <= 0.04)
                and not re.match(r"^(?:chapter|part|section|appendix|book|unit|\d+[\.:\s])\b", parsed_lines[i + 1].title, re.IGNORECASE)
            ):
                next_l = parsed_lines[i + 1]
                if next_l.page_style == "roman" and seen_arabic:
                    i += 2
                    continue
                if next_l.page_style == "arabic":
                    seen_arabic = True

                combined_title = f"{cur.title} {next_l.title}".strip()
                combined_raw = f"{cur.raw_text} {next_l.raw_text}"

                kind = "chapter"
                t_lower = combined_title.lower()
                if is_figure_list or any(t_lower.startswith(p) for p in fig_prefixes):
                    kind = "list_of_figures"
                elif is_table_list or any(t_lower.startswith(p) for p in tab_prefixes):
                    kind = "list_of_tables"

                merged_entries.append({
                    "title": combined_title,
                    "page_str": next_l.page_str,
                    "page_style": next_l.page_style,
                    "raw_text": combined_raw,
                    "x0": cur.line.bbox.x0,
                    "column_index": cur.line.column_index,
                    "has_leaders": next_l.has_dot_leaders,
                    "kind": kind,
                })
                i += 2  # Consumed both lines
            else:
                # Standalone non-entry line (e.g. section heading or noise), skip
                i += 1

    return merged_entries


def _resolve_physical_page(
    page_str: Optional[str],
    page_map: PageMapResult,
    doc_model: DocModel,
    toc_page_index: int,
) -> Tuple[int, Optional[int], float, str]:
    """
    Maps a printed page string to physical candidate page index using the PageMapModel.

    Returns:
        (resolved_page_index, offset, consistency_score, resolution_method)
    """
    total_pages = doc_model.total_pages
    fallback_p = min(total_pages - 1, toc_page_index + 1)

    if not page_str:
        return fallback_p, None, 0.0, "unresolved_missing_string"

    clean_str = page_str.strip()
    is_numeric = clean_str.isdigit()
    roman_val = roman_to_int(clean_str)

    # 1. Exact match against page_map labels
    for p_idx, entry in page_map.mapping.items():
        if entry.printed_label and entry.printed_label.lower() == clean_str.lower():
            offset = (p_idx - entry.numeric_value) if entry.numeric_value is not None else None
            return p_idx, offset, page_map.consistency_score, "exact_label_match"

    # 2. Numeric Arabic page matching
    if is_numeric:
        target_num = int(clean_str)
        # Search page_map for matching numeric_value
        for p_idx, entry in page_map.mapping.items():
            if entry.style == "arabic" and entry.numeric_value == target_num:
                offset = p_idx - target_num
                return p_idx, offset, page_map.consistency_score, "numeric_folio_match"

        # If not directly in mapping, project using detected offset
        if page_map.detected_arabic_offset is not None:
            projected = target_num + page_map.detected_arabic_offset
            if 0 <= projected < total_pages:
                return projected, page_map.detected_arabic_offset, round(page_map.consistency_score * 0.9, 4), "offset_projection"

        # Fall back to 1-based offset (physical = printed - 1)
        zero_based = target_num - 1
        clamped = max(0, min(total_pages - 1, zero_based))
        return clamped, -1, 0.0, "fallback_1based"

    # 3. Roman numeral page matching
    if roman_val is not None:
        for p_idx, entry in page_map.mapping.items():
            if entry.style == "roman" and entry.numeric_value == roman_val:
                return p_idx, 0, page_map.consistency_score, "roman_folio_match"

        # Roman numerals almost always reside in front matter (starting near page 0)
        clamped_roman = max(0, min(total_pages - 1, roman_val - 1))
        return clamped_roman, 0, round(page_map.consistency_score * 0.5, 4), "roman_projection"

    return fallback_p, None, 0.0, "unresolved_format"


def _find_target_heading_geometry(
    doc_model: DocModel,
    page_index: int,
    title: str,
    own_toc_page: int = -1,
) -> Tuple[float, Optional[float], Optional[str], int, bool]:
    """
    Searches the target candidate page for a heading line matching the TOC title.
    Enforces self-match guard: any line on own_toc_page cannot be used as target heading evidence.

    Returns:
        (y, font_size, line_id, excluded_self_count, self_matched)
    """
    if page_index < 0 or page_index >= len(doc_model.pages):
        return 0.0, None, None, 0, False

    page = doc_model.pages[page_index]
    norm_title = title.lower().strip()

    # Normalize punctuation and whitespace for fuzzy matching
    clean_title_words = re.findall(r"\w+", norm_title)
    if not clean_title_words:
        return 0.0, None, None, 0, False

    # Collect matching candidate lines from target page with their page index
    raw_matches: List[Tuple[EngineLine, int]] = []
    for line in page.lines:
        if line.is_header or line.is_footer:
            continue
        line_norm = line.text.lower()
        line_words = re.findall(r"\w+", line_norm)
        if not line_words:
            continue

        # Check word overlap
        overlap = sum(1 for w in clean_title_words if w in line_words)
        if overlap >= min(2, len(clean_title_words)):
            raw_matches.append((line, page_index))

    # Self-match guard check
    filtered_matches, excluded_count = _filter_target_heading_lines(raw_matches, own_toc_page)
    self_matched = any(p == own_toc_page for _, p in filtered_matches)

    best_match: Optional[EngineLine] = None
    best_overlap = 0

    for line, _ in filtered_matches:
        line_norm = line.text.lower()
        line_words = re.findall(r"\w+", line_norm)
        overlap = sum(1 for w in clean_title_words if w in line_words)
        if overlap > best_overlap:
            best_overlap = overlap
            best_match = line

    if best_match is not None:
        return round(best_match.bbox.y0, 6), best_match.font_size, best_match.line_id, excluded_count, self_matched

    return 0.0, None, None, excluded_count, self_matched
