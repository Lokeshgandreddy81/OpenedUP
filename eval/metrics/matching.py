"""eval/metrics/matching.py

Boundary extraction and one-to-one monotonic boundary matching for Chapter Extraction.
Follows SPEC v1.0.0 boundary definitions, coordinate tolerance, and document edge rules.
"""

from __future__ import annotations

import difflib
import re
import string
from dataclasses import dataclass
from typing import List, Optional, Tuple

import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))
from chapter_schemas import Boundary, Segment, Y_TOLERANCE


@dataclass(frozen=True)
class EvaluatedBoundary:
    """Internal segment boundary extracted for evaluation (excludes document edges)."""
    page_index: int
    y: float
    segment_type: str
    title: str
    segment_id: str
    line_id: Optional[str] = None


def is_document_edge(boundary: Boundary, total_pages: int) -> bool:
    """SPEC §4.1 / §5 Invariants 4 & 6: Document edges are (0, 0.0) and (total_pages - 1, 1.0).

    Boundary evaluation metrics strictly exclude document edges.
    """
    if boundary.page_index == 0 and abs(boundary.y - 0.0) <= Y_TOLERANCE:
        return True
    if boundary.page_index == total_pages - 1 and abs(boundary.y - 1.0) <= Y_TOLERANCE:
        return True
    return False


def normalize_title(title: str) -> str:
    """Normalizes title for similarity comparison: casefold, strip leading numbering and punctuation."""
    if not title:
        return ""
    s = title.strip().casefold()
    # Strip leading chapter/part/section/appendix prefixes and numbers (Arabic, Roman)
    s = re.sub(
        r"^(?:chapter|part|section|appendix|book|volume)?\s*(?:[0-9]+|[ivxlcdm]+|[a-z])\b\s*[:.\-–—]?\s*",
        "",
        s,
        flags=re.IGNORECASE,
    )
    # Strip leading and trailing punctuation & whitespace
    s = s.strip(string.punctuation + " ")
    return s


def compute_title_similarity(t1: str, t2: str) -> float:
    """Title similarity metric using Python standard library difflib.SequenceMatcher.

    Chosen because it is deterministic, symmetric, bounded in [0.0, 1.0], requires zero
    external dependencies, and aligns with the Playbook >= 0.85 title threshold.
    """
    n1 = normalize_title(t1)
    n2 = normalize_title(t2)
    if not n1 and not n2:
        return 1.0
    if not n1 or not n2:
        return 0.0
    return difflib.SequenceMatcher(None, n1, n2).ratio()


def extract_evaluated_boundaries(segments: List[Segment], total_pages: int) -> List[EvaluatedBoundary]:
    """Extracts internal segment starting boundaries for a document, excluding document edges."""
    boundaries: List[EvaluatedBoundary] = []
    # Sort segments by sort_order for deterministic traversal
    sorted_segs = sorted(segments, key=lambda s: s.sort_order)

    for seg in sorted_segs:
        b = seg.start_boundary
        if not is_document_edge(b, total_pages):
            boundaries.append(
                EvaluatedBoundary(
                    page_index=b.page_index,
                    y=b.y,
                    segment_type=seg.segment_type,
                    title=seg.title,
                    segment_id=seg.id,
                    line_id=b.line_id,
                )
            )

    # Sort boundaries monotonically by (page_index, y)
    return sorted(boundaries, key=lambda b: (b.page_index, b.y))


@dataclass
class MatchResult:
    """Result of monotonic one-to-one boundary alignment."""
    matched_pairs: List[Tuple[EvaluatedBoundary, EvaluatedBoundary]]  # (gold, pred)
    unmatched_gold: List[EvaluatedBoundary]
    unmatched_pred: List[EvaluatedBoundary]
    title_matches: List[bool]  # title_sim >= 0.85 for each matched pair
    type_matches: List[bool]   # gold.type == pred.type for each matched pair

    @property
    def tp(self) -> int:
        return len(self.matched_pairs)

    @property
    def fp(self) -> int:
        return len(self.unmatched_pred)

    @property
    def fn(self) -> int:
        return len(self.unmatched_gold)


def match_boundaries(
    gold: List[EvaluatedBoundary],
    pred: List[EvaluatedBoundary],
    page_tolerance: int = 0,
    require_title_match: bool = False,
    title_threshold: float = 0.85,
) -> MatchResult:
    """One-to-one monotonic matching of predicted boundaries to gold boundaries.

    Uses dynamic programming to find the maximum-weight monotonic alignment:
    - Candidate match if |pred.page_index - gold.page_index| <= page_tolerance
    - If require_title_match is True, title_similarity must also be >= title_threshold
    - Tie-breaking weights: exact page bonus (10.0), title similarity (0.0 to 1.0),
      and vertical coordinate proximity (1.0 - |dy|).
    """
    n_g = len(gold)
    n_p = len(pred)

    if n_g == 0 or n_p == 0:
        return MatchResult(
            matched_pairs=[],
            unmatched_gold=list(gold),
            unmatched_pred=list(pred),
            title_matches=[],
            type_matches=[],
        )

    # Precompute candidate scores
    def candidate_weight(g: EvaluatedBoundary, p: EvaluatedBoundary) -> Optional[float]:
        page_diff = abs(p.page_index - g.page_index)
        if page_diff > page_tolerance:
            return None
        sim = compute_title_similarity(g.title, p.title)
        if require_title_match and sim < title_threshold:
            return None

        # Base match weight
        weight = 100.0
        # Exact page bonus
        if page_diff == 0:
            weight += 10.0
        # Y proximity bonus
        y_diff = abs(p.y - g.y)
        weight += (1.0 - min(y_diff, 1.0))
        # Title bonus
        weight += sim
        # Same segment type bonus
        if p.segment_type == g.segment_type:
            weight += 0.5
        return weight

    # DP table: dp[i][j] = (max_weight, backpointer)
    dp = [[0.0] * (n_p + 1) for _ in range(n_g + 1)]
    choice = [[0] * (n_p + 1) for _ in range(n_g + 1)]  # 1: match (i, j), 2: skip gold, 3: skip pred

    for i in range(1, n_g + 1):
        for j in range(1, n_p + 1):
            g = gold[i - 1]
            p = pred[j - 1]
            w = candidate_weight(g, p)

            # Option 1: Match g and p (if candidate)
            best_val = -1.0
            best_ch = 0
            if w is not None:
                val = dp[i - 1][j - 1] + w
                if val > best_val:
                    best_val = val
                    best_ch = 1

            # Option 2: Skip gold
            if dp[i - 1][j] > best_val:
                best_val = dp[i - 1][j]
                best_ch = 2

            # Option 3: Skip pred
            if dp[i][j - 1] > best_val:
                best_val = dp[i][j - 1]
                best_ch = 3

            dp[i][j] = max(0.0, best_val)
            choice[i][j] = best_ch

    # Backtrack to reconstruct monotonic alignment
    matched_pairs: List[Tuple[EvaluatedBoundary, EvaluatedBoundary]] = []
    i, j = n_g, n_p
    matched_g_indices = set()
    matched_p_indices = set()

    while i > 0 and j > 0:
        ch = choice[i][j]
        if ch == 1:
            matched_pairs.append((gold[i - 1], pred[j - 1]))
            matched_g_indices.add(i - 1)
            matched_p_indices.add(j - 1)
            i -= 1
            j -= 1
        elif ch == 2:
            i -= 1
        elif ch == 3:
            j -= 1
        else:
            break

    # Reverse pairs to restore monotonic order
    matched_pairs.reverse()

    unmatched_gold = [gold[k] for k in range(n_g) if k not in matched_g_indices]
    unmatched_pred = [pred[k] for k in range(n_p) if k not in matched_p_indices]

    title_matches = [
        compute_title_similarity(g.title, p.title) >= title_threshold
        for g, p in matched_pairs
    ]
    type_matches = [
        g.segment_type == p.segment_type
        for g, p in matched_pairs
    ]

    return MatchResult(
        matched_pairs=matched_pairs,
        unmatched_gold=unmatched_gold,
        unmatched_pred=unmatched_pred,
        title_matches=title_matches,
        type_matches=type_matches,
    )
