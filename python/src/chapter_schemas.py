"""
Pydantic schemas for Chapter Extraction pipeline.
Mirrors packages/contracts/src/schemas/chapterExtraction.ts.
Compatible with Pydantic v2.

DRIFT RISK NOTE (TypeScript Zod vs. Python Pydantic):
TypeScript contracts are defined via Zod (chapterExtraction.ts), whereas Python
extraction engine contracts are defined via Pydantic v2 (chapter_schemas.py).
Because these schemas live in two distinct language ecosystems, any manual addition,
deletion, or modification of fields in one without an identical change in the other
creates a schema drift hazard.
Both are validated against a shared fixture suite in scripts/.
"""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

SegmentType = Literal[
    "front_matter",
    "part",
    "chapter",
    "back_matter",
    "other",
]

ExtractionStatus = Literal[
    "auto_accepted",
    "needs_review",
    "no_structure",
    "failed",
]

SignalSource = Literal[
    "outline_bookmark",
    "printed_toc",
    "typography_heading",
    "regex_pattern",
    "semantic_topic_shift",
    "visual_layout",
    "vision_multimodal",
]


Y_TOLERANCE: float = 1e-4


class Boundary(BaseModel):
    """
    Exact coordinates of a structural boundary.
    page_index is 0-based physical PDF page index.
    y is normalized vertical coordinate [0.0, 1.0] from page top.
    """
    page_index: int = Field(..., ge=0, description="0-based physical page index")
    y: float = Field(..., ge=0.0, le=1.0, description="Normalized vertical position [0.0, 1.0]")
    line_id: Optional[str] = Field(None, description="Optional unique identifier for line bounding box")


class Evidence(BaseModel):
    """
    Structural signal evidence contributing to boundary detection.
    """
    signal: SignalSource
    raw_text: str
    page_index: int = Field(..., ge=0)
    y: Optional[float] = Field(None, ge=0.0, le=1.0)
    font_size: Optional[float] = Field(None, gt=0.0)
    is_bold: Optional[bool] = None
    confidence: float = Field(..., ge=0.0, le=1.0)
    details: Optional[Dict[str, Any]] = None


class Candidate(BaseModel):
    """
    Discovered heading candidate before boundary reconciliation.
    """
    candidate_id: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    raw_heading: str
    candidate_page_index: int = Field(..., ge=0)
    y: float = Field(..., ge=0.0, le=1.0)
    detected_level: int = Field(1, ge=1)
    font_size: Optional[float] = Field(None, gt=0.0)
    relative_font_scale: Optional[float] = Field(None, gt=0.0)
    signals: List[Evidence] = Field(..., min_length=1)
    confidence: float = Field(..., ge=0.0, le=1.0)


class UncertainBoundary(BaseModel):
    """
    Uncertain boundary location flagged for review.
    """
    boundary: Boundary
    reason: str = Field(..., min_length=1)
    candidate_alternatives: List[Candidate] = Field(default_factory=list)


class ConfidenceThresholds(BaseModel):
    """
    Configurable thresholds carried in the result.
    Pipeline writes them; validators read them when checking status/confidence agreement.

    Definition:
    - auto_accept: Minimum pipeline confidence required for auto_accepted status (e.g. 0.85).
    - review: Minimum pipeline confidence floor (e.g. 0.50); extractions below this threshold
      trigger human review or fall back to no_structure/failed.
    Invariant: auto_accept > review.
    """
    auto_accept: float = Field(..., ge=0.0, le=1.0)
    review: float = Field(..., ge=0.0, le=1.0)

    @model_validator(mode="after")
    def validate_thresholds(self) -> ConfidenceThresholds:
        if self.auto_accept <= self.review:
            raise ValueError(f"auto_accept ({self.auto_accept}) must be > review ({self.review})")
        return self


class Segment(BaseModel):
    """
    An atomic document structural division.

    end_page is defined by content: the 1-based physical page containing
    the last line of this segment's primary body or heading content (excluding
    running headers/footers in the detected margin bands).
    The segment's own heading line is always counted as primary content.
    Must satisfy: start_page <= end_page <= end_boundary.page_index + 1.
    """
    id: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    segment_type: SegmentType
    display_number: Optional[str] = Field(None, description="Display number e.g. '1', 'IV', 'A'")
    sort_order: float = Field(..., ge=0.0, description="Strictly monotonic sort order")
    parent_part_id: Optional[str] = None
    start_boundary: Boundary
    end_boundary: Boundary
    start_page: int = Field(..., ge=1, description="1-based physical page for backward compatibility")
    end_page: int = Field(..., ge=1, description="1-based physical page for backward compatibility")
    word_count: int = Field(..., ge=0)
    content: Optional[str] = ""
    summary: Optional[str] = None
    key_topics: Optional[List[str]] = Field(default_factory=list)
    evidence: Optional[List[Evidence]] = Field(default_factory=list)
    confidence: float = Field(..., ge=0.0, le=1.0)

    @field_validator("title")
    @classmethod
    def validate_title_non_empty(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Segment title must not be empty or whitespace")
        return stripped

    @model_validator(mode="after")
    def validate_segment_invariants(self) -> Segment:
        # Boundary order invariant
        if self.start_boundary.page_index > self.end_boundary.page_index:
            raise ValueError(
                f"start_boundary.page_index ({self.start_boundary.page_index}) must be <= "
                f"end_boundary.page_index ({self.end_boundary.page_index})"
            )
        if self.start_boundary.page_index == self.end_boundary.page_index:
            if (self.end_boundary.y - self.start_boundary.y) <= Y_TOLERANCE:
                raise ValueError(
                    f"start_boundary.y ({self.start_boundary.y}) must be < "
                    f"end_boundary.y ({self.end_boundary.y}) for segments on the same page"
                )

        # 1-based start_page compatibility invariant
        if self.start_page != self.start_boundary.page_index + 1:
            raise ValueError(
                f"start_page ({self.start_page}) must match start_boundary.page_index + 1 "
                f"({self.start_boundary.page_index + 1})"
            )

        # Content-based end_page validation: start_page <= end_page <= end_boundary.page_index + 1
        if self.end_page < self.start_page:
            raise ValueError(
                f"end_page ({self.end_page}) must be >= start_page ({self.start_page})"
            )
        if self.end_page > self.end_boundary.page_index + 1:
            raise ValueError(
                f"end_page ({self.end_page}) must be <= end_boundary.page_index + 1 ({self.end_boundary.page_index + 1})"
            )
        return self


class ExtractionTimings(BaseModel):
    total_ms: float = Field(..., ge=0.0)
    stages: Optional[Dict[str, float]] = None


class LlmUsage(BaseModel):
    prompt_tokens: int = Field(..., ge=0)
    completion_tokens: int = Field(..., ge=0)
    model: Optional[str] = None
    cost_usd: Optional[float] = Field(None, ge=0.0)


class ExtractionResult(BaseModel):
    """
    Top-level result schema for chapter extraction.
    """
    schema_version: str = Field(..., pattern=r"^1\.\d+\.\d+$")
    pipeline_version: str = Field(..., min_length=1)
    document_title: str = Field(..., min_length=1)
    total_pages: int = Field(..., ge=1)
    total_words: int = Field(..., ge=0)
    status: ExtractionStatus
    thresholds: ConfidenceThresholds
    flags: List[str] = Field(default_factory=list)
    segments: List[Segment]
    uncertain_boundaries: List[UncertainBoundary] = Field(default_factory=list)
    signals_used: List[SignalSource] = Field(default_factory=list)
    confidence: float = Field(..., ge=0.0, le=1.0)
    timings: ExtractionTimings
    llm_usage: Optional[LlmUsage] = None
    error: Optional[str] = None

    @model_validator(mode="after")
    def validate_extraction_result_invariants(self) -> ExtractionResult:
        auto_t = self.thresholds.auto_accept
        review_t = self.thresholds.review

        # Invariant: auto_accept threshold must be > review threshold
        if auto_t <= review_t:
            raise ValueError(
                f"thresholds.auto_accept ({auto_t}) must be > thresholds.review ({review_t})"
            )

        # Status vs Confidence agreement
        if self.status == "auto_accepted" and self.confidence < auto_t:
            raise ValueError(
                f"Status auto_accepted requires confidence >= thresholds.auto_accept ({auto_t}), got {self.confidence}"
            )
        if self.status == "needs_review" and self.confidence >= auto_t:
            raise ValueError(
                f"Status needs_review requires confidence < thresholds.auto_accept ({auto_t}), got {self.confidence}"
            )
        if self.status == "needs_review" and self.confidence < review_t:
            raise ValueError(
                f"Status needs_review requires confidence >= thresholds.review ({review_t}), got {self.confidence}. "
                "Documents below review threshold must be classified as no_structure or failed."
            )

        # no_structure documents cannot have confidence >= thresholds.auto_accept
        if self.status == "no_structure" and self.confidence >= auto_t:
            raise ValueError(
                f"Status no_structure requires confidence < thresholds.auto_accept ({auto_t}), got {self.confidence}"
            )

        # needs_review => requires either uncertain boundaries or flags explaining review requirement
        if self.status == "needs_review" and len(self.uncertain_boundaries) == 0 and len(self.flags) == 0:
            raise ValueError(
                "Status needs_review requires at least one uncertain_boundary or at least one flag explaining the review requirement"
            )

        if self.status == "failed":
            if len(self.segments) > 0:
                raise ValueError("Failed extraction must contain 0 segments")
            if not self.error:
                raise ValueError("Failed extraction must provide an error message")

        # Uncertain boundaries agreement: auto_accepted must have 0 uncertain boundaries
        if self.status == "auto_accepted" and len(self.uncertain_boundaries) > 0:
            raise ValueError(
                f"auto_accepted status must not have uncertain_boundaries (found {len(self.uncertain_boundaries)})"
            )

        # Non-failed documents with segments: check sort_order monotonicity & spatial order / no overlap
        if self.status != "failed" and len(self.segments) > 0:
            for i in range(len(self.segments) - 1):
                cur = self.segments[i]
                nxt = self.segments[i + 1]

                if cur.sort_order >= nxt.sort_order:
                    raise ValueError(
                        f"Segments out of order: sort_order index {i} "
                        f"({cur.sort_order}) >= index {i + 1} ({nxt.sort_order})"
                    )

                # Spatial order and no-overlap invariant (applies to ALL statuses including no_structure)
                is_parent_child = (cur.segment_type == "part" and nxt.parent_part_id == cur.id)
                if not is_parent_child:
                    overlaps_page = nxt.start_boundary.page_index < cur.end_boundary.page_index
                    overlaps_y = (
                        nxt.start_boundary.page_index == cur.end_boundary.page_index and
                        nxt.start_boundary.y < cur.end_boundary.y - Y_TOLERANCE
                    )
                    if overlaps_page or overlaps_y:
                        raise ValueError(
                            f"Spatial order / overlap violation: segment {nxt.id} starts at "
                            f"(p{nxt.start_boundary.page_index}, y={nxt.start_boundary.y}) before preceding segment {cur.id} "
                            f"ends at (p{cur.end_boundary.page_index}, y={cur.end_boundary.y})"
                        )

        # Leading, Contiguity, and Trailing rules:
        # Strictly enforced on structured documents (auto_accepted and needs_review).
        # Relaxed on no_structure documents where sections are ad-hoc and not book-framed.
        if (self.status == "auto_accepted" or self.status == "needs_review") and len(self.segments) > 0:
            # 1. Enforced Leading Rule (document edge): first segment must start at page_index: 0, y: 0.0
            # Note: First start boundary (0, 0.0) is a document edge; Phase 2 metrics exclude it.
            first = self.segments[0]
            if first.start_boundary.page_index != 0 or abs(first.start_boundary.y - 0.0) > Y_TOLERANCE:
                raise ValueError(
                    f"Leading gap: first segment {first.id} starts at "
                    f"(page_index: {first.start_boundary.page_index}, y: {first.start_boundary.y}), expected (page_index: 0, y: 0.0)"
                )

            # 2. Enforced Contiguity Rule for peers: start_{i+1} == end_i within Y_TOLERANCE (<= 1e-4)
            for i in range(len(self.segments) - 1):
                cur = self.segments[i]
                nxt = self.segments[i + 1]

                is_parent_child = (cur.segment_type == "part" and nxt.parent_part_id == cur.id)
                if not is_parent_child:
                    same_page = (nxt.start_boundary.page_index == cur.end_boundary.page_index)
                    same_y = (abs(nxt.start_boundary.y - cur.end_boundary.y) <= Y_TOLERANCE)

                    if not same_page or not same_y:
                        raise ValueError(
                            f"Contiguity violation (start_{{i+1}} != end_i): segment {nxt.id} starts at "
                            f"(p{nxt.start_boundary.page_index}, y={nxt.start_boundary.y}) but preceding segment {cur.id} "
                            f"ends at (p{cur.end_boundary.page_index}, y={cur.end_boundary.y})"
                        )

            # 3. Enforced Trailing Rule (document edge): last segment must end at page_index: total_pages - 1, y: 1.0
            # Note: Last end boundary (total_pages - 1, 1.0) is a document edge; Phase 2 metrics exclude it.
            last = self.segments[-1]
            if (last.end_boundary.page_index != self.total_pages - 1 or
                abs(last.end_boundary.y - 1.0) > Y_TOLERANCE):
                raise ValueError(
                    f"Trailing gap: last segment {last.id} ends at "
                    f"(page_index: {last.end_boundary.page_index}, y: {last.end_boundary.y}), expected (page_index: {self.total_pages - 1}, y: 1.0)"
                )

        return self
