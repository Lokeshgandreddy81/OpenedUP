# Slice 09 — Conditional verification

## Contract

Remove routine per-specialist peer-review calls and directed reply calls. The default path goes from completed specialist envelopes directly to Sara's synthesis. Run at most one bounded adversarial verifier only when an explicit trigger is present:

- two results disagree on the same planner-defined constrained axis;
- a strict verification tier is requested by the planner for a high-stakes/nuanced task;
- a completed result has low confidence, a blocking gap, or at least two unverified assumptions on a strict-tier task;
- a failed or timed-out specialist leaves a planned slice uncovered.

If a trigger is absent, Sara's synthesis compares the readable claims and states unresolved tensions instead of smoothing them over. The verifier receives only flagged fields and has a strict output/token cap.

## Seam and ownership

The backend orchestrator evaluates only validated machine-gatable fields. It owns the single verifier call and passes any audit note into synthesis. Coordinator messages and `round` history remain available for live updates and legacy archived records, but no new peer-chat topology is emitted.

## Verification

- Clean results make no verifier call.
- Each trigger independently enables no more than one verifier call.
- Multiple simultaneous triggers still produce one verifier call.
- No peer-review or handoff-reply model calls remain in the routine path.
- Verifier timeout/failure degrades to synthesis with explicit uncovered/uncertain status.

## Delegated decisions

Use one concise verifier prompt and a small output cap. Do not add recursive retries or agent-to-agent replies.
