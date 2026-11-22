"""
chapter_engine.witness.adapter

Budgeted, hash-cached, record/replay LLM witness execution & combination layer
(Phase 6 Steps 4 & 5):
- Enforces max_packets_per_document and temperature=0.0.
- Caches responses by SHA-256 of (packet, prompt, model).
- Logs model, prompt_hash, tokens, and latency per call.
- Supports order-swap / second-model disagreement detection: disagreeing answers
  or cannot_tell ALWAYS keep the document in needs_review.
- Strictly validates every LLM output through validate_witness_answer().
"""

from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Protocol, Tuple, Union

import fitz
from pydantic import BaseModel, Field

from chapter_engine.doc_model import DocModel
from chapter_engine.witness.packets import (
    EvidencePacket,
    build_evidence_packet,
    build_witness_prompt,
    estimate_tokens,
)
from chapter_engine.witness.validator import (
    ValidatedWitnessAnswer,
    validate_witness_answer,
)

try:
    from python.src.chapter_schemas import (
        Boundary,
        ExtractionResult,
        LlmUsage,
        SegmentType,
        UncertainBoundary,
    )
except ImportError:
    from chapter_schemas import (
        Boundary,
        ExtractionResult,
        LlmUsage,
        SegmentType,
        UncertainBoundary,
    )


_DEFAULT_WITNESS_CONFIG = Path(__file__).resolve().parent.parent / "config" / "witness.json"


def load_witness_config(config_path: Optional[Union[str, Path]] = None) -> Dict[str, Any]:
    path = Path(config_path) if config_path is not None else _DEFAULT_WITNESS_CONFIG
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


class WitnessCallLog(BaseModel):
    packet_id: str
    model: str
    prompt_hash: str
    prompt_tokens: int = 0
    completion_tokens: int = 0
    latency_ms: float = 0.0
    cached: bool = False
    decision: str = "cannot_tell"
    is_valid: bool = False
    rejection_reason: Optional[str] = None


class WitnessClientResponse(BaseModel):
    raw_text: str
    prompt_tokens: int = 0
    completion_tokens: int = 0
    model: str = "replay"


class WitnessClient(Protocol):
    def invoke(
        self,
        prompt: str,
        packet: EvidencePacket,
        model: str,
        temperature: float = 0.0,
    ) -> WitnessClientResponse:
        ...


class CallableWitnessClient:
    """
    Wraps a Python callable (prompt, packet, model, temperature) -> str | dict | WitnessClientResponse
    for deterministic offline unit/fuzz tests and custom provider wiring.
    """

    def __init__(
        self,
        fn: Callable[[str, EvidencePacket, str, float], Any],
    ) -> None:
        self._fn = fn

    def invoke(
        self,
        prompt: str,
        packet: EvidencePacket,
        model: str,
        temperature: float = 0.0,
    ) -> WitnessClientResponse:
        out = self._fn(prompt, packet, model, temperature)
        if isinstance(out, WitnessClientResponse):
            return out
        raw = out if isinstance(out, str) else json.dumps(out, ensure_ascii=False)
        return WitnessClientResponse(
            raw_text=raw,
            prompt_tokens=estimate_tokens(prompt),
            completion_tokens=estimate_tokens(raw),
            model=model,
        )


class ReplayWitnessClient:
    """
    Offline record-and-replay client backed by a JSON fixture file keyed by
    cache key (or packet_id / claimed_title fallback). Zero network calls.
    """

    def __init__(self, fixture_path: Union[str, Path]) -> None:
        self.fixture_path = Path(fixture_path)
        with open(self.fixture_path, "r", encoding="utf-8") as f:
            self.records: Dict[str, Any] = json.load(f)

    def invoke(
        self,
        prompt: str,
        packet: EvidencePacket,
        model: str,
        temperature: float = 0.0,
    ) -> WitnessClientResponse:
        prompt_hash = hashlib.sha256(prompt.encode("utf-8")).hexdigest()
        ck = compute_packet_cache_key(packet, prompt_hash, model)
        rec = (
            self.records.get(ck)
            or self.records.get(packet.packet_id)
            or self.records.get(f"{packet.claimed_page}:{packet.claimed_title}")
            or self.records.get(packet.claimed_title)
        )
        if rec is None:
            raw = json.dumps(
                {
                    "decision": "cannot_tell",
                    "page": None,
                    "title_line_id": None,
                    "reason": "no_recorded_fixture_entry",
                }
            )
            return WitnessClientResponse(
                raw_text=raw,
                prompt_tokens=estimate_tokens(prompt),
                completion_tokens=estimate_tokens(raw),
                model=model,
            )
        raw = rec if isinstance(rec, str) else json.dumps(rec, ensure_ascii=False)
        return WitnessClientResponse(
            raw_text=raw,
            prompt_tokens=estimate_tokens(prompt),
            completion_tokens=estimate_tokens(raw),
            model=model,
        )


def compute_packet_cache_key(packet: EvidencePacket, prompt_hash: str, model: str) -> str:
    payload = f"{packet.packet_id}|{prompt_hash}|{model}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


class WitnessCache:
    """
    Deterministic in-memory (and optional disk JSON) cache keyed by hash of
    (packet, prompt, model).
    """

    def __init__(self, cache_file: Optional[Union[str, Path]] = None) -> None:
        self._store: Dict[str, WitnessClientResponse] = {}
        self._cache_file = Path(cache_file) if cache_file is not None else None
        if self._cache_file is not None and self._cache_file.exists():
            with open(self._cache_file, "r", encoding="utf-8") as f:
                raw = json.load(f)
            for k, v in raw.items():
                self._store[k] = WitnessClientResponse.model_validate(v)

    def get(self, key: str) -> Optional[WitnessClientResponse]:
        return self._store.get(key)

    def set(self, key: str, value: WitnessClientResponse) -> None:
        self._store[key] = value
        if self._cache_file is not None:
            self._cache_file.parent.mkdir(parents=True, exist_ok=True)
            with open(self._cache_file, "w", encoding="utf-8") as f:
                json.dump({k: v.model_dump() for k, v in sorted(self._store.items())}, f, indent=2)


class WitnessRunSummary(BaseModel):
    result: ExtractionResult
    call_logs: List[WitnessCallLog] = Field(default_factory=list)
    resolved_count: int = 0
    disagreement_count: int = 0
    discarded_invalid_count: int = 0
    skipped_over_budget_count: int = 0


def _invoke_and_validate(
    client: WitnessClient,
    packet: EvidencePacket,
    model: str,
    temperature: float,
    min_title_sim: float,
    max_reason_words: int,
    cache: WitnessCache,
) -> Tuple[ValidatedWitnessAnswer, WitnessCallLog]:
    prompt, prompt_hash = build_witness_prompt(packet)
    cache_key = compute_packet_cache_key(packet, prompt_hash, model)
    t0 = time.perf_counter()

    cached_resp = cache.get(cache_key)
    if cached_resp is not None:
        resp = cached_resp
        was_cached = True
    else:
        resp = client.invoke(prompt, packet, model=model, temperature=temperature)
        cache.set(cache_key, resp)
        was_cached = False

    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    validated = validate_witness_answer(
        resp.raw_text,
        packet,
        min_title_similarity=min_title_sim,
        max_reason_words=max_reason_words,
    )
    log = WitnessCallLog(
        packet_id=packet.packet_id,
        model=model,
        prompt_hash=prompt_hash,
        prompt_tokens=0 if was_cached else resp.prompt_tokens,
        completion_tokens=0 if was_cached else resp.completion_tokens,
        latency_ms=latency_ms,
        cached=was_cached,
        decision=validated.decision,
        is_valid=validated.is_valid,
        rejection_reason=validated.rejection_reason,
    )
    return validated, log


def run_witness_resolution(
    extraction_result: ExtractionResult,
    doc_model: DocModel,
    client: WitnessClient,
    config: Optional[Dict[str, Any]] = None,
    cache: Optional[WitnessCache] = None,
    page_ocr_confidences: Optional[Dict[int, float]] = None,
    pdf_source: Optional[Union[str, Path, bytes, fitz.Document]] = None,
) -> WitnessRunSummary:
    """
    Resolves ONLY uncertain boundaries on a needs_review ExtractionResult using
    strictly validated witness packets.
    - Never runs on auto_accepted, no_structure, or failed documents.
    - Respects max_packets_per_document budget.
    - Runs optional order-swap check: any disagreement or cannot_tell retains needs_review.
    - Never alters ExtractionResult schema invariants.
    """
    cfg = config if config is not None else load_witness_config()
    if extraction_result.status != "needs_review" or not extraction_result.uncertain_boundaries:
        return WitnessRunSummary(result=extraction_result)

    model = str(cfg.get("model", "gemini-2.5-flash"))
    temperature = 0.0  # Playbook Phase 6 Step 2 mandates Temperature 0
    page_window = int(cfg.get("page_window", 2))
    first_lines = int(cfg.get("first_lines_per_page", 12))
    tail_lines = int(cfg.get("prev_page_tail_lines", 4))
    max_tokens = min(3000, int(cfg.get("max_tokens_per_packet", 3000)))
    max_packets = int(cfg.get("max_packets_per_document", 8))
    max_reason_words = int(cfg.get("max_reason_words", 25))
    min_sim = float(cfg.get("min_cited_line_title_similarity", 0.55))
    require_swap = bool(cfg.get("require_order_swap_agreement", True))
    scan_cfg = cfg.get("scan_detection", {})
    low_ocr_th = float(scan_cfg.get("low_ocr_confidence_threshold", 0.65))
    stamp_dpi = int(scan_cfg.get("stamp_dpi", 96))

    use_cache = cache if cache is not None else WitnessCache()

    # Map segments by start page to obtain claimed_title & claimed_type for each uncertain boundary
    seg_by_page = {s.start_boundary.page_index: s for s in extraction_result.segments}

    call_logs: List[WitnessCallLog] = []
    remaining_uncertain: List[UncertainBoundary] = []
    new_flags = list(extraction_result.flags)
    resolved_count = 0
    disagreement_count = 0
    discarded_invalid_count = 0
    skipped_over_budget_count = 0
    total_prompt_tokens = 0
    total_completion_tokens = 0

    for idx, ub in enumerate(extraction_result.uncertain_boundaries):
        if idx >= max_packets:
            skipped_over_budget_count += 1
            remaining_uncertain.append(ub)
            continue

        seg = seg_by_page.get(ub.boundary.page_index)
        claimed_type: SegmentType = seg.segment_type if seg is not None else "chapter"
        claimed_title = seg.title if seg is not None else ub.reason[:80]

        packet_fwd = build_evidence_packet(
            doc_model=doc_model,
            claimed_type=claimed_type,
            claimed_title=claimed_title,
            claimed_page=ub.boundary.page_index,
            page_window=page_window,
            first_lines_per_page=first_lines,
            prev_page_tail_lines=tail_lines,
            max_tokens=max_tokens,
            page_ocr_confidences=page_ocr_confidences,
            low_ocr_threshold=low_ocr_th,
            pdf_source=pdf_source,
            stamp_dpi=stamp_dpi,
            reverse_page_order=False,
        )
        ans_fwd, log_fwd = _invoke_and_validate(
            client, packet_fwd, model, temperature, min_sim, max_reason_words, use_cache
        )
        call_logs.append(log_fwd)
        total_prompt_tokens += log_fwd.prompt_tokens
        total_completion_tokens += log_fwd.completion_tokens
        if not ans_fwd.is_valid:
            discarded_invalid_count += 1

        final_ans = ans_fwd

        # Disagreement check via candidate-page order swap (Phase 6 Step 4)
        if require_swap and ans_fwd.is_valid and ans_fwd.decision in ("confirm", "move"):
            packet_rev = build_evidence_packet(
                doc_model=doc_model,
                claimed_type=claimed_type,
                claimed_title=claimed_title,
                claimed_page=ub.boundary.page_index,
                page_window=page_window,
                first_lines_per_page=first_lines,
                prev_page_tail_lines=tail_lines,
                max_tokens=max_tokens,
                page_ocr_confidences=page_ocr_confidences,
                low_ocr_threshold=low_ocr_th,
                pdf_source=pdf_source,
                stamp_dpi=stamp_dpi,
                reverse_page_order=True,
            )
            ans_rev, log_rev = _invoke_and_validate(
                client, packet_rev, model, temperature, min_sim, max_reason_words, use_cache
            )
            call_logs.append(log_rev)
            total_prompt_tokens += log_rev.prompt_tokens
            total_completion_tokens += log_rev.completion_tokens
            if not ans_rev.is_valid:
                discarded_invalid_count += 1

            agrees = (
                ans_rev.is_valid
                and ans_rev.decision == ans_fwd.decision
                and ans_rev.page == ans_fwd.page
                and ans_rev.title_line_id == ans_fwd.title_line_id
            )
            if not agrees:
                disagreement_count += 1
                if "WITNESS_DISAGREEMENT" not in new_flags:
                    new_flags.append("WITNESS_DISAGREEMENT")
                remaining_uncertain.append(ub)
                continue

        if final_ans.decision == "confirm" and final_ans.is_valid:
            resolved_count += 1
        elif final_ans.decision in ("move", "reject") and final_ans.is_valid:
            # Keep boundary flagged with witness recommendation until geometry re-framing confirms
            resolved_count += 1
            remaining_uncertain.append(
                UncertainBoundary(
                    boundary=Boundary(
                        page_index=final_ans.page if final_ans.page is not None else ub.boundary.page_index,
                        y=ub.boundary.y,
                        line_id=final_ans.title_line_id,
                    ),
                    reason=f"witness_{final_ans.decision}: {final_ans.reason}",
                    candidate_alternatives=ub.candidate_alternatives,
                )
            )
        else:
            # cannot_tell or discarded invalid output -> stays in needs_review
            remaining_uncertain.append(ub)

    llm_usage = LlmUsage(
        prompt_tokens=total_prompt_tokens,
        completion_tokens=total_completion_tokens,
        model=model,
    )
    updated_flags = sorted(set(new_flags))
    if not remaining_uncertain and not updated_flags:
        updated_flags.append("WITNESS_CONFIRMED_PENDING_CALIBRATION")

    updated = extraction_result.model_copy(
        update={
            "uncertain_boundaries": remaining_uncertain,
            "flags": updated_flags,
            "llm_usage": llm_usage,
        }
    )
    ExtractionResult.model_validate(updated.model_dump())

    return WitnessRunSummary(
        result=updated,
        call_logs=call_logs,
        resolved_count=resolved_count,
        disagreement_count=disagreement_count,
        discarded_invalid_count=discarded_invalid_count,
        skipped_over_budget_count=skipped_over_budget_count,
    )
