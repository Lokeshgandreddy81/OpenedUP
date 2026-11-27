# Slice 09 — Conditional verification

## Contract

Remove routine per-specialist peer-review calls and directed reply calls. The default path goes from completed specialist envelopes directly to Sara's synthesis. Run at most one bounded adversarial verifier only when validated structured results produce an explicit trigger:

- two results disagree on the same planner-defined constrained axis;
- a completed structured result reports a blocking gap;
- a completed, non-fallback result reports low confidence;
- a failed or timed-out specialist leaves a planned slice uncovered while at least one specialist completed;
- at least two completed, non-fallback results each contain three or more explicit assumptions/assumption-based claims.

Prose fallback by itself does not trigger verification. If fewer than ten seconds remain before the pre-synthesis deadline, record `insufficient_budget` and proceed to synthesis. The verifier is capped at 15 seconds and 700 output tokens, and never consumes the 25-second synthesis reserve.

If a trigger is absent, Sara's synthesis compares the readable claims and states unresolved tensions instead of smoothing them over. The verifier receives only flagged fields and has a strict output/token cap.

## Seam and ownership

The backend orchestrator evaluates only validated machine-gatable fields. It owns the single verifier call and passes any audit note into synthesis. A visible verification message is emitted only for non-empty issues; clean audits stay out of the activity feed. Legacy coordinator message kinds and historical peer-review/handoff rounds remain readable, but no new peer-chat topology is emitted. Text-free telemetry records trigger enums, outcome, parse status, elapsed time, issue count, and reported usage only.

## Verification

- Clean results make no verifier call.
- Each trigger independently enables no more than one verifier call.
- Multiple simultaneous triggers still produce one verifier call.
- No peer-review or handoff-reply model calls remain in the routine path.
- Verifier timeout/failure/invalid output degrades to synthesis with specialist evidence intact.
- Prose fallback low confidence alone does not trigger another call.
- Clean verifier results emit no coordination event; issue results emit one bounded event.
- Historical peer-review and handoff messages still deserialize and render.

## Delegated decisions

Use one concise verifier prompt and a small output cap. Do not add recursive retries or agent-to-agent replies.
