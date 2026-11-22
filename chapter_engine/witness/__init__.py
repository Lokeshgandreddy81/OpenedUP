"""
chapter_engine.witness

Phase 6 LLM-as-witness layer:
- Builds compact, budgeted evidence packets (<= 3,000 tokens) strictly for uncertain boundaries.
- Enforces closed-question JSON-only prompt with delimited question/evidence sections.
- Strictly validates every LLM answer in code; malformed/adversarial outputs become cannot_tell.
- Provides record/replay & hash-cached adapter with budget enforcement and order-swap disagreement checks.
"""

from chapter_engine.witness.adapter import (
    CallableWitnessClient,
    ReplayWitnessClient,
    WitnessCallLog,
    WitnessCache,
    WitnessClient,
    WitnessRunSummary,
    compute_packet_cache_key,
    load_witness_config,
    run_witness_resolution,
)
from chapter_engine.witness.packets import (
    EvidencePacket,
    PacketLine,
    PacketPageSlice,
    build_evidence_packet,
    build_witness_prompt,
    estimate_tokens,
    render_stamped_page_png,
)
from chapter_engine.witness.validator import (
    RawWitnessAnswer,
    ValidatedWitnessAnswer,
    WitnessDecision,
    validate_witness_answer,
)

__all__ = [
    "CallableWitnessClient",
    "ReplayWitnessClient",
    "WitnessCallLog",
    "WitnessCache",
    "WitnessClient",
    "WitnessRunSummary",
    "compute_packet_cache_key",
    "load_witness_config",
    "run_witness_resolution",
    "EvidencePacket",
    "PacketLine",
    "PacketPageSlice",
    "build_evidence_packet",
    "build_witness_prompt",
    "estimate_tokens",
    "render_stamped_page_png",
    "RawWitnessAnswer",
    "ValidatedWitnessAnswer",
    "WitnessDecision",
    "validate_witness_answer",
]
