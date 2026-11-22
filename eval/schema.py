"""eval/schema.py

Gold document label schema for Chapter Extraction evaluation (Phase 2).
Uses SPEC v1.0.0 boundary and segment models from python/src/chapter_schemas.py.
"""

from __future__ import annotations

import re
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

# Re-use SPEC v1.0.0 models
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "python", "src")))
from chapter_schemas import Boundary, Segment, SegmentType, Y_TOLERANCE

LabelQuality = Literal["gold", "silver", "synthetic", "agent_draft_unreviewed"]


class GoldDocumentLabel(BaseModel):
    """Schema for a ground-truth labeled PDF document in the eval corpus."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    pdf_sha256: str = Field(
        ...,
        description="SHA-256 hash of the target PDF file (64 lowercase hex characters)",
    )
    source: str = Field(
        ...,
        min_length=1,
        description="Origin URL, file path, repository, or 'synthetic'",
    )
    license: str = Field(
        ...,
        min_length=1,
        description="License under which this document/label is distributed",
    )
    doc_type: str = Field(
        ...,
        min_length=1,
        description="Document genre stratum: book, textbook, paper, slides, manual",
    )
    scanned: bool = Field(
        ...,
        description="Whether this PDF consists of rasterized page scans",
    )
    language: str = Field(
        ...,
        min_length=2,
        description="Primary language code (e.g. en, fr, de, es, zh, ar)",
    )
    script: str = Field(
        ...,
        min_length=3,
        description="Writing script family: Latin, Han, Arabic, Cyrillic, etc.",
    )
    page_count: int = Field(
        ...,
        gt=0,
        description="Total physical pages in the PDF document",
    )
    segments: List[Segment] = Field(
        ...,
        description="List of ground-truth structural segments matching SPEC v1.0.0",
    )
    label_quality: LabelQuality = Field(
        ...,
        description="Quality tier: 'gold' (human verified), 'silver' (bootstrapped from TOC/bookmarks), 'synthetic'",
    )
    annotator: str = Field(
        ...,
        min_length=1,
        description="Identifier of annotator, pipeline generator, or reviewer",
    )
    date: str = Field(
        ...,
        description="Annotation date formatted as YYYY-MM-DD",
    )

    @field_validator("pdf_sha256")
    @classmethod
    def validate_sha256(cls, v: str) -> str:
        clean = v.strip().lower()
        if not re.fullmatch(r"[0-9a-f]{64}", clean):
            raise ValueError(f"pdf_sha256 must be a 64-character lowercase hexadecimal hash, got '{v}'")
        return clean

    @field_validator("date")
    @classmethod
    def validate_date_format(cls, v: str) -> str:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v.strip()):
            raise ValueError(f"date must be formatted as YYYY-MM-DD, got '{v}'")
        return v.strip()

    @model_validator(mode="after")
    def validate_label_invariants(self) -> GoldDocumentLabel:
        pages = self.page_count

        if len(self.segments) == 0:
            raise ValueError(f"GoldDocumentLabel must contain at least one segment for page_count {pages}")

        # Validate segment boundaries respect page_count and internal monotonicity
        for i, seg in enumerate(self.segments):
            if seg.start_boundary.page_index >= pages:
                raise ValueError(
                    f"Segment '{seg.id}' start_boundary page_index {seg.start_boundary.page_index} "
                    f"exceeds page_count {pages}"
                )
            if seg.end_boundary.page_index >= pages:
                raise ValueError(
                    f"Segment '{seg.id}' end_boundary page_index {seg.end_boundary.page_index} "
                    f"exceeds page_count {pages}"
                )
            # Within-segment spatial order
            if seg.start_boundary.page_index > seg.end_boundary.page_index:
                raise ValueError(
                    f"Segment '{seg.id}' start_boundary page_index {seg.start_boundary.page_index} "
                    f"> end_boundary page_index {seg.end_boundary.page_index}"
                )
            if seg.start_boundary.page_index == seg.end_boundary.page_index:
                if seg.start_boundary.y >= seg.end_boundary.y - Y_TOLERANCE:
                    raise ValueError(
                        f"Segment '{seg.id}' start_boundary.y ({seg.start_boundary.y}) "
                        f"must be < end_boundary.y ({seg.end_boundary.y}) for segments on the same page"
                    )

        # Validate monotonic sort order & spatial order / no overlap
        for i in range(len(self.segments) - 1):
            curr = self.segments[i]
            nxt = self.segments[i + 1]
            if curr.sort_order >= nxt.sort_order:
                raise ValueError(
                    f"Segment sort_order violation at index {i}: "
                    f"'{curr.id}' ({curr.sort_order}) >= '{nxt.id}' ({nxt.sort_order})"
                )

            is_parent_child = (curr.segment_type == "part" and nxt.parent_part_id == curr.id)
            if not is_parent_child:
                overlaps_page = nxt.start_boundary.page_index < curr.end_boundary.page_index
                overlaps_y = (
                    nxt.start_boundary.page_index == curr.end_boundary.page_index and
                    nxt.start_boundary.y < curr.end_boundary.y - Y_TOLERANCE
                )
                if overlaps_page or overlaps_y:
                    raise ValueError(
                        f"Spatial order / overlap violation: segment '{nxt.id}' starts at "
                        f"(p{nxt.start_boundary.page_index}, y={nxt.start_boundary.y}) before preceding segment '{curr.id}' "
                        f"ends at (p{curr.end_boundary.page_index}, y={curr.end_boundary.y})"
                    )

        # 1. Enforced Leading Rule (document edge): first segment must start at (page_index: 0, y: 0.0)
        first = self.segments[0]
        if first.start_boundary.page_index != 0 or abs(first.start_boundary.y - 0.0) > Y_TOLERANCE:
            raise ValueError(
                f"Leading gap: first segment '{first.id}' starts at "
                f"(page_index: {first.start_boundary.page_index}, y: {first.start_boundary.y}), "
                f"expected (page_index: 0, y: 0.0)"
            )

        # 2. Enforced Contiguity Rule: start_{i+1} == end_i within Y_TOLERANCE (<= 1e-4) for peer segments
        for i in range(len(self.segments) - 1):
            curr = self.segments[i]
            nxt = self.segments[i + 1]

            is_parent_child = (curr.segment_type == "part" and nxt.parent_part_id == curr.id)
            if not is_parent_child:
                same_page = (nxt.start_boundary.page_index == curr.end_boundary.page_index)
                same_y = (abs(nxt.start_boundary.y - curr.end_boundary.y) <= Y_TOLERANCE)

                if not same_page or not same_y:
                    raise ValueError(
                        f"Contiguity violation (start_{{i+1}} != end_i): segment '{nxt.id}' starts at "
                        f"(p{nxt.start_boundary.page_index}, y={nxt.start_boundary.y}) but preceding segment '{curr.id}' "
                        f"ends at (p{curr.end_boundary.page_index}, y={curr.end_boundary.y})"
                    )

        # 3. Enforced Trailing Rule (document edge): last segment must end at (page_index: page_count - 1, y: 1.0)
        last = self.segments[-1]
        if (last.end_boundary.page_index != pages - 1 or
            abs(last.end_boundary.y - 1.0) > Y_TOLERANCE):
            raise ValueError(
                f"Trailing gap: last segment '{last.id}' ends at "
                f"(page_index: {last.end_boundary.page_index}, y: {last.end_boundary.y}), "
                f"expected (page_index: {pages - 1}, y: 1.0)"
            )

        return self


def derive_segment_ends(
    raw_segments: List[Dict[str, Any]],
    total_pages: int,
) -> List[Dict[str, Any]]:
    """Derives strictly contiguous segment end boundaries from segment starts.

    Guarantees:
    - First segment starts at (0, 0.0) if not specified
    - Each segment i ends at start_boundary of segment i+1
    - Final segment ends at (total_pages - 1, 1.0)
    - start_page and end_page derived consistently
    Prevents UI/helper from ever producing a gapped or un-framed label.
    """
    if not raw_segments:
        return []

    if total_pages < 1:
        raise ValueError(f"total_pages must be >= 1, got {total_pages}")

    n = len(raw_segments)
    derived: List[Dict[str, Any]] = []

    for i, seg in enumerate(raw_segments):
        seg_dict = dict(seg)
        # Parse or default start boundary
        start_b = seg_dict.get("start_boundary")
        if start_b is None:
            if i == 0:
                start_b = {"page_index": 0, "y": 0.0}
            else:
                raise ValueError(f"Missing start_boundary for segment index {i}")
        elif isinstance(start_b, Boundary):
            start_b = {"page_index": start_b.page_index, "y": start_b.y}
        elif isinstance(start_b, (list, tuple)) and len(start_b) == 2:
            start_b = {"page_index": int(start_b[0]), "y": float(start_b[1])}
        elif isinstance(start_b, dict):
            start_b = dict(start_b)

        # Force leading edge for first segment
        if i == 0:
            start_b["page_index"] = 0
            start_b["y"] = 0.0

        seg_dict["start_boundary"] = start_b
        sp = start_b["page_index"] + 1
        seg_dict["start_page"] = sp

        # Derive end boundary
        if i < n - 1:
            nxt_raw = raw_segments[i + 1]
            nxt_start_b = nxt_raw.get("start_boundary")
            if isinstance(nxt_start_b, Boundary):
                nxt_start_dict = {"page_index": nxt_start_b.page_index, "y": nxt_start_b.y}
            elif isinstance(nxt_start_b, (list, tuple)) and len(nxt_start_b) == 2:
                nxt_start_dict = {"page_index": int(nxt_start_b[0]), "y": float(nxt_start_b[1])}
            elif isinstance(nxt_start_b, dict):
                nxt_start_dict = dict(nxt_start_b)
            else:
                raise ValueError(f"Missing start_boundary for next segment index {i+1}")
            end_b = nxt_start_dict
        else:
            end_b = {"page_index": total_pages - 1, "y": 1.0}

        seg_dict["end_boundary"] = end_b
        ep = end_b["page_index"] + 1
        if end_b["y"] == 0.0 and end_b["page_index"] > start_b["page_index"]:
            ep = max(sp, end_b["page_index"])
        seg_dict["end_page"] = ep

        # Map type to segment_type if needed
        if "segment_type" not in seg_dict and "type" in seg_dict:
            seg_dict["segment_type"] = seg_dict["type"]

        # Default id if missing
        if "id" not in seg_dict or not seg_dict["id"]:
            seg_dict["id"] = f"seg_{i+1:03d}"

        # Default sort_order if missing
        if "sort_order" not in seg_dict or seg_dict["sort_order"] is None:
            seg_dict["sort_order"] = float(i + 1)

        # Default word_count and confidence if missing
        if "word_count" not in seg_dict or seg_dict["word_count"] is None:
            seg_dict["word_count"] = 0
        if "confidence" not in seg_dict or seg_dict["confidence"] is None:
            seg_dict["confidence"] = 1.0

        derived.append(seg_dict)

    return derived
