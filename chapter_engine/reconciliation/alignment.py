"""
chapter_engine.reconciliation.alignment

Step 2 of Phase 5: Monotonic dynamic programming alignment of printed-TOC
Candidate records to physical (page_index, y) heading positions.

Key guarantees:
- Strict monotonicity over (page_index, y) so mid-page chapter starts on the same
  physical page are supported (never restricted to k < j on page index alone).
- Explicit unmatched-entry skip transition with configurable penalty.
- Local running page offset consistency without forcing one constant global offset.
- Resolves printed page labels (roman, arabic, sectioned) through PageMapResult.
- Filters out level-99 (list_of_figures / list_of_tables) entries prior to alignment.
- Never self-matches lines residing on a detected TOC page.
"""

from __future__ import annotations

import bisect
import math
from statistics import median
from typing import Any, Dict, List, Optional, Set, Tuple

from pydantic import BaseModel, Field

from chapter_engine.doc_model import DocModel, EngineLine
from chapter_engine.page_map import PageMapResult, roman_to_int
from chapter_engine.reconciliation.cascade import (
    get_body_lines,
    merge_adjacent_heading_text,
    title_similarity,
)

try:
    from python.src.chapter_schemas import Candidate, Evidence, Y_TOLERANCE
except ImportError:
    from chapter_schemas import Candidate, Evidence, Y_TOLERANCE


class CandidateAnchor(BaseModel):
    page_index: int
    y: float
    line_id: str
    text: str
    heading_strength: float
    font_size: float
    is_bold: bool


class AlignedEntry(BaseModel):
    toc_entry_index: int
    candidate_id: str
    title: str
    raw_heading: str
    detected_level: int = 1
    target_page_index: int
    target_y: float = 0.0
    matched_line_id: Optional[str] = None
    title_similarity: float = 0.0
    heading_strength: float = 0.0
    alignment_score: float = 0.0
    local_offset: Optional[int] = None
    is_matched: bool = False
    is_verified: bool = False
    source_signal: str = "printed_toc"
    signals: List[Evidence] = Field(default_factory=list)


def _extract_printed_label(candidate: Candidate) -> Optional[str]:
    for ev in candidate.signals:
        d = ev.details or {}
        lbl = d.get("printed_page_label")
        if lbl is not None and str(lbl).strip():
            return str(lbl).strip()
    return None


def _resolve_expected_physical_page(
    printed_label: Optional[str],
    fallback_page: int,
    page_map: Optional[PageMapResult],
    total_pages: int,
) -> Tuple[Optional[int], Optional[int]]:
    """
    Resolves a printed page label string via PageMapResult into
    (expected_physical_page_index, printed_numeric_value).
    Handles arabic, roman numerals, and non-numeric labels safely.
    """
    if not printed_label:
        return (max(0, min(total_pages - 1, fallback_page)), None)

    clean = printed_label.strip()
    num_val: Optional[int] = None
    if clean.isdigit():
        num_val = int(clean)
    else:
        r = roman_to_int(clean.lower())
        if r is not None:
            num_val = r

    if page_map is not None:
        # 1. Exact label match in PageMapResult.mapping
        for phys_idx, entry in sorted(page_map.mapping.items()):
            if entry.printed_label and entry.printed_label.strip().casefold() == clean.casefold():
                return (max(0, min(total_pages - 1, phys_idx)), num_val)
        # 2. Numeric match with matching style
        if num_val is not None:
            want_style = "arabic" if clean.isdigit() else "roman"
            for phys_idx, entry in sorted(page_map.mapping.items()):
                if entry.numeric_value == num_val and entry.style == want_style:
                    return (max(0, min(total_pages - 1, phys_idx)), num_val)
            # 3. Arabic offset fallback
            if want_style == "arabic" and page_map.detected_arabic_offset is not None:
                est = num_val + page_map.detected_arabic_offset
                if 0 <= est < total_pages:
                    return (est, num_val)

    return (max(0, min(total_pages - 1, fallback_page)), num_val)


def _build_body_anchors(
    doc_model: DocModel,
    toc_pages: Set[int],
    typography_candidates: Optional[List[Candidate]] = None,
) -> List[CandidateAnchor]:
    """
    Builds an ordered list of physical (page_index, y) heading anchors from DocModel
    (and optional typography candidates), excluding TOC pages and running headers/footers.
    """
    body_fs = max(doc_model.body_font_size, 1.0)
    typo_by_line: Dict[str, float] = {}
    for c in typography_candidates or []:
        for ev in c.signals:
            d = ev.details or {}
            lid = d.get("line_id")
            if lid:
                typo_by_line[str(lid)] = max(typo_by_line.get(str(lid), 0.0), c.confidence)

    anchors: List[CandidateAnchor] = []
    for page in doc_model.pages:
        if page.page_index in toc_pages:
            continue
        body_lines = get_body_lines(page)
        for idx, line in enumerate(body_lines):
            txt = line.text.strip()
            if not txt or len(txt) > 160:
                continue
            scale = line.font_size / body_fs
            in_typo = line.line_id in typo_by_line
            # Keep lines that look like potential headings OR appear near top of page
            if not (in_typo or scale >= 1.08 or line.is_bold or idx < 6):
                continue

            merged_txt = merge_adjacent_heading_text(body_lines, idx, page.height)
            size_score = min(1.0, max(0.0, (scale - 0.95) / 0.65))
            bold_score = 0.25 if line.is_bold else 0.0
            top_score = 0.20 if line.bbox.y0 <= 0.45 else 0.05
            typo_bonus = 0.25 * typo_by_line.get(line.line_id, 0.0)
            strength = min(1.0, 0.40 * size_score + bold_score + top_score + typo_bonus)

            anchors.append(
                CandidateAnchor(
                    page_index=page.page_index,
                    y=max(0.0, min(1.0, line.bbox.y0)),
                    line_id=line.line_id,
                    text=merged_txt,
                    heading_strength=round(strength, 4),
                    font_size=line.font_size,
                    is_bold=line.is_bold,
                )
            )

    anchors.sort(key=lambda a: (a.page_index, a.y, a.line_id))
    return anchors


def _is_strictly_after(prev_a: CandidateAnchor, cur_a: CandidateAnchor) -> bool:
    if cur_a.page_index > prev_a.page_index:
        return True
    if cur_a.page_index == prev_a.page_index:
        return (cur_a.y - prev_a.y) > Y_TOLERANCE
    return False


def align_toc_to_pages(
    toc_candidates: List[Candidate],
    doc_model: DocModel,
    page_map: Optional[PageMapResult] = None,
    config: Optional[Dict[str, Any]] = None,
    toc_page_indices: Optional[Set[int]] = None,
    typography_candidates: Optional[List[Candidate]] = None,
    enforce_monotonic: bool = True,
) -> List[AlignedEntry]:
    """
    Aligns printed-TOC Candidate records to physical body anchors via monotonic DP
    over (page_index, y), allowing unmatched entries with a configurable penalty and
    scoring local offset consistency without enforcing a single constant offset.
    """
    # Filter out level-99 (list of figures / list of tables) before alignment
    chapter_toc = [c for c in toc_candidates if c.detected_level != 99]
    if not chapter_toc:
        return []

    cfg = (config or {}).get("alignment", {})
    w_title = float(cfg.get("title_similarity_weight", 0.45))
    w_head = float(cfg.get("heading_strength_weight", 0.30))
    w_offset = float(cfg.get("offset_consistency_weight", 0.25))
    unmatched_penalty = float(cfg.get("unmatched_toc_penalty", 0.35))
    gap_penalty_per_page = float(cfg.get("page_gap_penalty_per_excess_page", 0.002))
    max_expected_pages = int(cfg.get("max_expected_chapter_pages", 80))
    min_match_score = float(cfg.get("min_match_score", 0.28))
    unpaginated_min_sim = float(cfg.get("unpaginated_min_title_similarity", 0.65))
    min_match_similarity = float(
        (config or {}).get("cascade", {}).get("min_title_similarity_verify", 0.55)
    )

    toc_pages: Set[int] = set(toc_page_indices or set())
    for c in toc_candidates:
        for ev in c.signals:
            d = ev.details or {}
            if "toc_page_index" in d:
                try:
                    toc_pages.add(int(d["toc_page_index"]))
                except (TypeError, ValueError):
                    pass

    anchors = _build_body_anchors(doc_model, toc_pages, typography_candidates)
    n = len(chapter_toc)
    m = len(anchors)
    total_pages = doc_model.total_pages

    # Pre-resolve expected physical page and printed numeric value for each TOC entry
    expected_pages: List[int] = []
    printed_nums: List[Optional[int]] = []
    has_printed_label: List[bool] = []
    for c in chapter_toc:
        lbl = _extract_printed_label(c)
        has_printed_label.append(lbl is not None)
        exp_p, num_v = _resolve_expected_physical_page(lbl, c.candidate_page_index, page_map, total_pages)
        expected_pages.append(exp_p if exp_p is not None else max(0, min(total_pages - 1, c.candidate_page_index)))
        printed_nums.append(num_v)

    if m == 0:
        return [
            AlignedEntry(
                toc_entry_index=i,
                candidate_id=c.candidate_id,
                title=c.title,
                raw_heading=c.raw_heading,
                detected_level=c.detected_level,
                target_page_index=expected_pages[i],
                target_y=0.0,
                matched_line_id=None,
                title_similarity=0.0,
                heading_strength=0.0,
                alignment_score=0.0,
                local_offset=None,
                is_matched=False,
                is_verified=False,
                source_signal="printed_toc",
                signals=list(c.signals),
            )
            for i, c in enumerate(chapter_toc)
        ]

    # Precompute anchor page indices for fast window search
    anchor_pages = [a.page_index for a in anchors]

    # Precompute pair match scores - only over plausible anchors
    pair_sim: Dict[Tuple[int, int], float] = {}
    pair_score: Dict[Tuple[int, int], float] = {}
    valid_j_per_i: List[List[int]] = [[] for _ in range(n)]

    for i, c in enumerate(chapter_toc):
        exp_p = expected_pages[i]
        paginated = has_printed_label[i]

        if paginated:
            # Search within generous window [exp_p - 15, exp_p + 15]
            # using bisect on anchor_pages
            j_start = bisect.bisect_left(anchor_pages, exp_p - 15)
            j_end = bisect.bisect_right(anchor_pages, exp_p + 15)
            search_indices = range(j_start, j_end)
        else:
            search_indices = range(m)

        for j in search_indices:
            a = anchors[j]
            dist = abs(a.page_index - exp_p) if paginated else 0
            if paginated and dist > 15:
                continue

            sim = title_similarity(c.title, a.text)
            pair_sim[(i, j)] = sim

            if sim < min_match_similarity:
                continue
            if not paginated and sim < unpaginated_min_sim:
                continue
            if paginated:
                offset_score = math.exp(-dist / 4.0)
                if sim < 0.35 and dist > 2:
                    continue
            else:
                offset_score = 0.50

            sc = w_title * sim + w_head * a.heading_strength + w_offset * offset_score
            if sc >= min_match_score:
                pair_score[(i, j)] = sc
                valid_j_per_i[i].append(j)

    # Monotonic DP stores only reachable columns. Most candidate pairs are
    # filtered above, so allocating an (n + 1) x (m + 1) dense matrix wastes
    # memory on states that cannot be reached.
    NEG_INF = -1e12
    # Shift anchor index by +1 so state col 0 represents "no anchor matched yet" (-1), col j+1 represents anchor j.
    dp_rows: List[Dict[int, float]] = [{0: 0.0}]
    parent_rows: List[Dict[int, Tuple[int, bool]]] = [{}]

    for i in range(1, n + 1):
        prev_row = dp_rows[i - 1]
        prev_active = sorted(prev_row)
        current_row: Dict[int, float] = {}
        current_parent: Dict[int, Tuple[int, bool]] = {}

        # Transition A: skip TOC entry i-1 (unmatched)
        for col in prev_active:
            prev_val = prev_row[col]
            cand_val = prev_val - unmatched_penalty
            if cand_val > current_row.get(col, NEG_INF):
                current_row[col] = cand_val
                current_parent[col] = (col, False)

        # Transition B: match TOC entry i-1 to valid anchors j (col = j + 1)
        valid_j = valid_j_per_i[i - 1]
        for j in valid_j:
            sc = pair_score.get((i - 1, j), NEG_INF)
            if sc <= -1e8:
                continue
            cur_a = anchors[j]
            best_prev_val = NEG_INF
            best_prev_col = -1

            # Option B1: first match (prev_col == 0)
            if 0 in prev_row:
                best_prev_val = prev_row[0] + sc
                best_prev_col = 0

            # Option B2: previous matched anchor k
            for prev_col in prev_active:
                if prev_col == 0:
                    continue
                k = prev_col - 1
                if enforce_monotonic and k >= j:
                    continue
                prev_val = prev_row[prev_col]
                prev_a = anchors[k]
                if enforce_monotonic and not _is_strictly_after(prev_a, cur_a):
                    continue

                # Local offset consistency between adjacent matched TOC entries
                local_bonus = 0.0
                if printed_nums[i - 1] is not None and i >= 2 and printed_nums[i - 2] is not None:
                    prev_off = prev_a.page_index - printed_nums[i - 2]
                    cur_off = cur_a.page_index - printed_nums[i - 1]
                    off_diff = abs(cur_off - prev_off)
                    if off_diff == 0:
                        local_bonus = 0.12
                    elif off_diff <= 1:
                        local_bonus = 0.06
                    else:
                        local_bonus = -min(0.15, 0.03 * off_diff)

                page_gap = max(0, cur_a.page_index - prev_a.page_index)
                excess = max(0, page_gap - max_expected_pages)
                gap_pen = excess * gap_penalty_per_page

                val = prev_val + sc + local_bonus - gap_pen
                if val > best_prev_val:
                    best_prev_val = val
                    best_prev_col = prev_col

            target_col = j + 1
            if best_prev_col >= 0 and best_prev_val > current_row.get(target_col, NEG_INF):
                current_row[target_col] = best_prev_val
                current_parent[target_col] = (best_prev_col, True)

        dp_rows.append(current_row)
        parent_rows.append(current_parent)

    # Backtrack from best ending column at row n
    best_end_col = max(dp_rows[n], key=dp_rows[n].get)
    choices: List[Optional[int]] = [None] * n
    cur_i, cur_col = n, best_end_col
    while cur_i > 0:
        pinfo = parent_rows[cur_i].get(cur_col)
        if pinfo is None:
            break
        prev_col, matched = pinfo
        if matched and cur_col > 0:
            choices[cur_i - 1] = cur_col - 1
        cur_i, cur_col = cur_i - 1, prev_col

    # Compute running median local offset for reporting
    offsets: List[int] = []
    for i, a_idx in enumerate(choices):
        if a_idx is not None and printed_nums[i] is not None:
            offsets.append(anchors[a_idx].page_index - printed_nums[i])
    med_offset = int(round(median(offsets))) if offsets else None

    aligned: List[AlignedEntry] = []
    for i, c in enumerate(chapter_toc):
        a_idx = choices[i]
        if a_idx is not None:
            a = anchors[a_idx]
            sim = pair_sim.get((i, a_idx), 0.0)
            loc_off = (a.page_index - printed_nums[i]) if printed_nums[i] is not None else med_offset
            aligned.append(
                AlignedEntry(
                    toc_entry_index=i,
                    candidate_id=c.candidate_id,
                    title=c.title,
                    raw_heading=c.raw_heading,
                    detected_level=c.detected_level,
                    target_page_index=a.page_index,
                    target_y=a.y,
                    matched_line_id=a.line_id,
                    title_similarity=round(sim, 4),
                    heading_strength=a.heading_strength,
                    alignment_score=round(max(0.0, min(1.0, pair_score.get((i, a_idx), 0.0))), 4),
                    local_offset=loc_off,
                    is_matched=True,
                    is_verified=(sim >= 0.45 and a.line_id is not None),
                    source_signal="printed_toc",
                    signals=list(c.signals),
                )
            )
        else:
            # Unmatched entry retained with is_matched=False and matched_line_id=None
            est_p = expected_pages[i]
            if printed_nums[i] is not None and med_offset is not None:
                est_p = max(0, min(total_pages - 1, printed_nums[i] + med_offset))
            aligned.append(
                AlignedEntry(
                    toc_entry_index=i,
                    candidate_id=c.candidate_id,
                    title=c.title,
                    raw_heading=c.raw_heading,
                    detected_level=c.detected_level,
                    target_page_index=est_p,
                    target_y=0.0,
                    matched_line_id=None,
                    title_similarity=0.0,
                    heading_strength=0.0,
                    alignment_score=0.0,
                    local_offset=med_offset,
                    is_matched=False,
                    is_verified=False,
                    source_signal="printed_toc",
                    signals=list(c.signals),
                )
            )

    return aligned
