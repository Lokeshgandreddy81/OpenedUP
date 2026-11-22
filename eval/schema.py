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

        # Validate segment boundaries respect page_count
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

        # Validate monotonic sort order
        for i in range(len(self.segments) - 1):
            curr = self.segments[i]
            nxt = self.segments[i + 1]
            if curr.sort_order >= nxt.sort_order:
                raise ValueError(
                    f"Segment sort_order violation at index {i}: "
                    f"'{curr.id}' ({curr.sort_order}) >= '{nxt.id}' ({nxt.sort_order})"
                )

        return self
