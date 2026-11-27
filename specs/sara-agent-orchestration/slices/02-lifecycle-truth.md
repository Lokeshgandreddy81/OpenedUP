# Slice 02 — Lifecycle truth

## Contract

The run lifecycle reaches an explicit terminal outcome on success, partial specialist/review failure, total failure, or cancellation. Live events and final state share one run ID and are derived from the backend orchestrator's transitions. Useful completed reports survive later failures.

## API seam and ownership

Backend orchestrator owns transitions; `chatProgress.ts` owns the wire contract; controller serializes; frontend reducer merges. Add only the minimum additive phase/outcome fields needed to represent failed/cancelled/partial outcomes. Ensure the Anthropic skill/tool-loop early return cannot silently bypass selected swarm orchestration.

## Verification

Inject failures/abort at planning, each specialist, review, and synthesis. Assert terminal events and final snapshot agree. Cover SSE forwarding and non-stream response. Run focused backend and contract tests plus typecheck. No visual artifact in this slice.

## Decisions delegated

Internal transition helper layout is delegated. Wire values and terminal semantics are not.

## Must stay green

Existing event consumers and old archived `ChatSwarmState` records remain readable; direct chat and presentation repair remain unchanged.

## Human feedback

No blocking review needed. Preserve old archived data through optional additions only.
