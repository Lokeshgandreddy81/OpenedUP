"""
chapter_engine.signals.sequence

Numbering-sequence signal for chapter extraction.
Analyzes candidate titles and raw headings to discover, group, and validate
monotonic numbering sequences:
- Arabic numbers (1, 2, 3...)
- Roman numerals (I, II, III, IV...)
- Alphabetic letters (A, B, C...)
- CJK numerals (一, 二, 三, 四...)

Identifies sequence anomalies:
- Missing numbers (gap_after = True)
- Duplicate numbering (duplicate = True)
- Part restarts (restart = True, e.g. Part 1 Chapter 1, Part 2 Chapter 1)

Emits sequence membership as Evidence conforming to python/src/chapter_schemas.py.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Literal, Optional, Tuple, Union
from pydantic import BaseModel, Field

try:
    from python.src.chapter_schemas import Candidate, Evidence
except ImportError:
    from chapter_schemas import Candidate, Evidence


ROMAN_VALUES = {
    "i": 1, "v": 5, "x": 10, "l": 50, "c": 100, "d": 500, "m": 1000
}

CJK_VALUES = {
    "零": 0, "〇": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5,
    "六": 6, "七": 7, "八": 8, "九": 9, "十": 10, "百": 100, "千": 1000
}


def parse_strict_roman(s: str) -> Optional[int]:
    """
    Parses a strictly formed standard Roman numeral string.
    Rejects English words like 'mix', 'civil', 'did'.
    """
    s_clean = s.strip().lower()
    if not s_clean:
        return None
    # Strict regex matching standard roman numerals up to 3999
    roman_regex = r"^m{0,3}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$"
    if not re.match(roman_regex, s_clean):
        return None

    # Disallow spurious false matches for common English words
    if s_clean in ("mix", "civil", "did", "id", "im", "mid", "dim", "mil"):
        return None

    res = 0
    prev = 0
    for c in reversed(s_clean):
        val = ROMAN_VALUES.get(c, 0)
        if val < prev:
            res -= val
        else:
            res += val
        prev = val
    return res if res > 0 else None


def parse_cjk_numeral(s: str) -> Optional[int]:
    """
    Parses common Chinese/Japanese numerals up to 9999.
    """
    s_clean = s.strip()
    if not s_clean:
        return None
    if not all(c in CJK_VALUES for c in s_clean):
        return None

    total = 0
    current = 0
    for c in s_clean:
        val = CJK_VALUES[c]
        if val >= 10:
            if current == 0:
                current = 1
            total += current * val
            current = 0
        else:
            current = val
    total += current
    return total if total > 0 else None


class SequenceItem(BaseModel):
    """
    Parsed numbering data for a single candidate.
    """
    candidate_id: str
    page_index: int
    raw_heading: str
    number_value: Union[int, str]
    number_type: Literal["arabic", "roman", "letter", "cjk", "unknown"]
    part_prefix: Optional[str] = None
    gap_after: bool = False
    restart: bool = False
    duplicate: bool = False


class SequenceGroup(BaseModel):
    """
    A contiguous or structured sequence of candidates.
    """
    number_type: str
    part_prefix: Optional[str] = None
    items: List[SequenceItem] = Field(default_factory=list)
    has_gaps: bool = False
    has_restarts: bool = False


class SequenceAnalysisResult(BaseModel):
    """
    Result of sequence analysis across candidates.
    """
    sequences: List[SequenceGroup] = Field(default_factory=list)
    total_numbered_candidates: int = 0
    unsequenced_candidate_ids: List[str] = Field(default_factory=list)


def extract_number_from_heading(text: str) -> Optional[Tuple[Union[int, str], str, Optional[str]]]:
    """
    Extracts number value, number type, and optional part prefix from a heading string.
    Returns: (number_value, number_type, part_prefix) or None.
    """
    s = text.strip()

    # 1. Part + Chapter format: e.g. "Part 1, Chapter 2: Foundations"
    part_match = re.match(r"^(?:part|parte)\s+([0-9ivxlcdm]+)[\s,:\-]+chapter\s+([0-9]+)\b", s, re.IGNORECASE)
    if part_match:
        part_str, ch_str = part_match.groups()
        return int(ch_str), "arabic", f"Part {part_str}"

    # 2. CJK Chapter: "第一章 基础概念" or "第1章"
    cjk_match = re.match(r"^第\s*([0-9一二三四五六七八九十百千]+)\s*[章篇节]", s)
    if cjk_match:
        val_str = cjk_match.group(1)
        if val_str.isdigit():
            return int(val_str), "arabic", None
        cjk_val = parse_cjk_numeral(val_str)
        if cjk_val is not None:
            return cjk_val, "cjk", None

    # 3. Explicit Chapter/Part keyword: "Chapter 1", "Kapitel IV", "Appendix A"
    kw_match = re.match(
        r"^(?:chapter|kapitel|chapitre|capitulo|capítulo|glava|rozdział|глава|appendix|anhang|annexe|apéndice)\s+([0-9]+|[a-z]|[ivxlcdm]+)\b",
        s,
        re.IGNORECASE,
    )
    if kw_match:
        token = kw_match.group(1).strip()
        if token.isdigit():
            return int(token), "arabic", None
        # Try Roman
        rom = parse_strict_roman(token)
        if rom is not None:
            return rom, "roman", None
        # Single letter
        if len(token) == 1 and token.isalpha():
            return token.upper(), "letter", None

    # 4. Numeric prefix: "1. Introduction" or "1 - Introduction" or "1: Introduction"
    num_prefix_match = re.match(r"^([0-9]+)[\.\:\s\-]+[a-zA-Z\u4e00-\u9fff]", s)
    if num_prefix_match:
        return int(num_prefix_match.group(1)), "arabic", None

    # 5. Roman numeral prefix: "IV. Discussion"
    rom_prefix_match = re.match(r"^([ivxlcdm]+)[\.\:\s\-]+[a-zA-Z]", s, re.IGNORECASE)
    if rom_prefix_match:
        token = rom_prefix_match.group(1)
        rom = parse_strict_roman(token)
        if rom is not None:
            return rom, "roman", None

    # 6. CJK prefix: "一、基础知识"
    cjk_prefix_match = re.match(r"^([一二三四五六七八九十百千]+)[、\.\s]", s)
    if cjk_prefix_match:
        cjk_val = parse_cjk_numeral(cjk_prefix_match.group(1))
        if cjk_val is not None:
            return cjk_val, "cjk", None

    return None


def analyze_sequences(candidates: List[Candidate]) -> SequenceAnalysisResult:
    """
    Analyzes candidates to detect and validate sequences.
    """
    # Sort candidates by (page_index, y)
    sorted_cands = sorted(candidates, key=lambda c: (c.candidate_page_index, c.y))

    items: List[SequenceItem] = []
    unsequenced: List[str] = []

    for c in sorted_cands:
        extracted = extract_number_from_heading(c.raw_heading)
        if extracted is None:
            unsequenced.append(c.candidate_id)
            continue

        num_val, num_type, part_pref = extracted
        items.append(SequenceItem(
            candidate_id=c.candidate_id,
            page_index=c.candidate_page_index,
            raw_heading=c.raw_heading,
            number_value=num_val,
            number_type=num_type,
            part_prefix=part_pref,
        ))

    if not items:
        return SequenceAnalysisResult(unsequenced_candidate_ids=unsequenced)

    # Group items into logical sequences
    # Group by number_type and part_prefix
    groups_dict: Dict[Tuple[str, Optional[str]], List[SequenceItem]] = {}
    for item in items:
        key = (item.number_type, item.part_prefix)
        groups_dict.setdefault(key, []).append(item)

    sequence_groups: List[SequenceGroup] = []

    for (n_type, part_pref), group_items in groups_dict.items():
        has_gaps = False
        has_restarts = False

        # Evaluate sequential continuity
        for i in range(len(group_items)):
            cur = group_items[i]

            # Check restart (e.g. restarts at 1)
            if i > 0:
                prev = group_items[i - 1]
                if isinstance(cur.number_value, int) and isinstance(prev.number_value, int):
                    if cur.number_value <= prev.number_value:
                        cur.restart = True
                        has_restarts = True
                    elif cur.number_value == prev.number_value:
                        cur.duplicate = True

            # Check gap
            if i + 1 < len(group_items):
                nxt = group_items[i + 1]
                if isinstance(cur.number_value, int) and isinstance(nxt.number_value, int):
                    if not nxt.restart and nxt.number_value > cur.number_value + 1:
                        cur.gap_after = True
                        has_gaps = True

        sequence_groups.append(SequenceGroup(
            number_type=n_type,
            part_prefix=part_pref,
            items=group_items,
            has_gaps=has_gaps,
            has_restarts=has_restarts,
        ))

    return SequenceAnalysisResult(
        sequences=sequence_groups,
        total_numbered_candidates=len(items),
        unsequenced_candidate_ids=unsequenced,
    )


def augment_candidates_with_sequence_evidence(
    candidates: List[Candidate],
    analysis: Optional[SequenceAnalysisResult] = None,
) -> List[Candidate]:
    """
    Attaches sequence Evidence to matching Candidate objects.
    In strict adherence to the frozen python/src/chapter_schemas.py,
    the evidence uses signal="regex_pattern" with details.signal_name="numbered_sequence",
    satisfying 100% Pydantic v2 validation without mutating frozen contracts.
    """
    if analysis is None:
        analysis = analyze_sequences(candidates)

    items_by_cand_id: Dict[str, SequenceItem] = {}
    for grp in analysis.sequences:
        for it in grp.items:
            items_by_cand_id[it.candidate_id] = it

    augmented: List[Candidate] = []
    for c in candidates:
        it = items_by_cand_id.get(c.candidate_id)
        if it is None:
            augmented.append(c)
            continue

        conf = 0.95 if not it.gap_after and not it.duplicate else 0.70
        seq_evidence = Evidence(
            signal="regex_pattern",
            raw_text=it.raw_heading,
            page_index=c.candidate_page_index,
            y=c.y,
            font_size=c.font_size,
            is_bold=None,
            confidence=conf,
            details={
                "signal_name": "numbered_sequence",
                "evidence_kind": "numbered_sequence",
                "number_value": it.number_value,
                "number_type": it.number_type,
                "part_prefix": it.part_prefix,
                "gap_after": it.gap_after,
                "restart": it.restart,
                "duplicate": it.duplicate,
            },
        )

        # Append evidence to candidate
        new_signals = list(c.signals) + [seq_evidence]
        new_cand = c.model_copy(update={"signals": new_signals})
        augmented.append(new_cand)

    return augmented
