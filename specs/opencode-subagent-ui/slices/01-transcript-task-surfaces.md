# Slice 1 — Transcript task surfaces

## Purpose

Bring Sara's transcript task rows and delegating state in line with OpenCode's subagent tool presentation.

## Reference behavior

- Delegation appears as a compact 36px, 8px-radius layer surface with a progress indicator and concise label.
- A task row has a quiet 8px-radius inner surface with 8px/12px padding.
- The title uses 13px/20px medium text; an optional short subtitle uses the same size with regular weight.
- A progress indicator appears only while the agent is running.
- The trailing chevron is revealed on hover and keyboard focus, and remains visible on touch.

## Sara behavior to preserve

- Activating a task row opens the existing agent inspector; Sara does not currently expose child-session IDs or navigation routes.
- Keep status available to assistive technology and preserve failure distinction.
- Keep tool/evidence summaries, cancellation, and detailed objectives in Sara's existing inspector and coordination surfaces.
- Do not render delegated instructions, objective text, or private context into the transcript task row.

## Acceptance

- Existing status and privacy tests still pass after updating assertions for the OpenCode-like row structure.
- Desktop pointer, keyboard focus, and touch presentation remain usable.
- No backend contract or unrelated subagent surfaces change in this slice.
