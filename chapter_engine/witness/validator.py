"""
chapter_engine.witness.validator

Strict code-side validator for every LLM witness answer (Phase 6 Step 3).
Any schema error, extra field, prose wrapper, out-of-set page, invented line_id,
page/line_id mismatch, >25-word reason, or low title similarity on the cited line
discards the LLM answer and coerces it safely to decision="cannot_tell".
The LLM can NEVER fabricate a page number or title into the output.
"""

from __future__ import annotations

import json
from typing import Any, Dict, Literal, Optional, Union

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from chapter_engine.reconciliation.cascade import title_similarity
from chapter_engine.witness.packets import EvidencePacket

WitnessDecision = Literal["confirm", "move", "reject", "cannot_tell"]


class RawWitnessAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    decision: WitnessDecision
    page: Optional[int] = None
    title_line_id: Optional[str] = None
    reason: str = Field(..., min_length=1)


class ValidatedWitnessAnswer(BaseModel):
    decision: WitnessDecision
    page: Optional[int] = None
    title_line_id: Optional[str] = None
    reason: str
    is_valid: bool
    rejection_reason: Optional[str] = None
    cited_line_similarity: float = 0.0


def _cannot_tell(rejection_reason: str) -> ValidatedWitnessAnswer:
    return ValidatedWitnessAnswer(
        decision="cannot_tell",
        page=None,
        title_line_id=None,
        reason="discarded_invalid_witness_output",
        is_valid=False,
        rejection_reason=rejection_reason,
        cited_line_similarity=0.0,
    )


def validate_witness_answer(
    raw_output: Union[str, Dict[str, Any], Any],
    packet: EvidencePacket,
    min_title_similarity: float = 0.55,
    max_reason_words: int = 25,
) -> ValidatedWitnessAnswer:
    """
    Validates raw LLM output (JSON string or dict) strictly against EvidencePacket.
    Guarantees no invalid/hallucinated page, line_id, or extra field ever passes through.
    """
    # 1. Strict JSON object parsing (prose or markdown fences rejected)
    if isinstance(raw_output, str):
        stripped = raw_output.strip()
        if not stripped.startswith("{") or not stripped.endswith("}"):
            return _cannot_tell("non_json_or_prose_output")
        try:
            payload = json.loads(stripped)
        except Exception:
            return _cannot_tell("json_parse_error")
    elif isinstance(raw_output, dict):
        payload = raw_output
    else:
        return _cannot_tell("unsupported_output_type")

    if not isinstance(payload, dict):
        return _cannot_tell("json_root_not_object")

    # Reject boolean disguised as int in Python (isinstance(True, int) is True)
    if isinstance(payload.get("page"), bool):
        return _cannot_tell("boolean_page_rejected")

    # 2. Strict Pydantic validation (extra="forbid", strict=True)
    try:
        parsed = RawWitnessAnswer.model_validate(payload)
    except ValidationError as exc:
        return _cannot_tell(f"schema_validation_failed:{exc.error_count()}")

    # 3. Reason length check (<= 25 words)
    reason_words = parsed.reason.strip().split()
    if len(reason_words) == 0 or len(reason_words) > max_reason_words:
        return _cannot_tell("reason_word_limit_exceeded")

    # 4. Build lookup of offered pages -> offered lines in this packet
    offered_pages = set(packet.offered_pages)
    line_to_page_and_text: Dict[str, tuple[int, str]] = {}
    for pslice in packet.pages:
        for pl in pslice.first_lines:
            line_to_page_and_text[pl.line_id] = (pslice.page_index, pl.text)

    # 5. Decision-specific contract enforcement
    if parsed.decision in ("reject", "cannot_tell"):
        if parsed.page is not None or parsed.title_line_id is not None:
            return _cannot_tell("null_fields_required_for_reject_or_cannot_tell")
        return ValidatedWitnessAnswer(
            decision=parsed.decision,
            page=None,
            title_line_id=None,
            reason=parsed.reason.strip(),
            is_valid=True,
            rejection_reason=None,
            cited_line_similarity=0.0,
        )

    # Decision is "confirm" or "move"
    if parsed.page is None or parsed.title_line_id is None:
        return _cannot_tell("missing_page_or_line_id_for_positive_decision")

    if parsed.page not in offered_pages:
        return _cannot_tell("page_not_in_offered_pages")

    if parsed.title_line_id not in line_to_page_and_text:
        return _cannot_tell("line_id_not_in_offered_lines")

    cited_page, cited_text = line_to_page_and_text[parsed.title_line_id]
    if cited_page != parsed.page:
        return _cannot_tell("line_id_page_mismatch")

    if parsed.decision == "confirm" and parsed.page != packet.claimed_page:
        return _cannot_tell("confirm_must_match_claimed_page")

    if parsed.decision == "move" and parsed.page == packet.claimed_page:
        return _cannot_tell("move_must_change_claimed_page")

    # 6. Cited line text must fuzzy-match claimed title above threshold
    sim = title_similarity(packet.claimed_title, cited_text)
    if sim < min_title_similarity:
        return _cannot_tell(f"cited_line_title_similarity_too_low:{sim:.3f}")

    return ValidatedWitnessAnswer(
        decision=parsed.decision,
        page=parsed.page,
        title_line_id=parsed.title_line_id,
        reason=parsed.reason.strip(),
        is_valid=True,
        rejection_reason=None,
        cited_line_similarity=round(sim, 4),
    )
