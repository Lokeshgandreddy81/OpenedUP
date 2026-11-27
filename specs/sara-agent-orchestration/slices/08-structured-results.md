# Slice 08 — Structured specialist results

## Contract

Specialists return a validated compact envelope with machine-gatable signals (`confidence: high|medium|low`, `unverifiedAssumptionsCount`, `hasBlockingGap`, and optional planner-defined constrained `axisPosition`) plus synthesis-readable `headline`, `keyPoints`, `assumptions`, and `gaps`. Each key point has a claim, a basis (`user_context|reasoning|assumption`), and confidence. `basis` and confidence are provenance/organization cues, not factual proof.

The planner may declare a `verificationTier` (`standard|strict`), non-overlapping specialist `doNotCover` boundaries, and an allowed choice enum for shared decision axes. No code compares free-text claims for semantic contradiction. Only same-axis values constrained by the planner's allowed choices are comparable in TypeScript.

## Seam and ownership

The backend owns schema validation and parsing. The contracts package owns the optional result shape used in SSE and archived conversation data. The panel renders a one-line headline and compact points, with the full envelope inside the existing expandable trace. Existing prose-only archived agents remain readable through an explicit legacy fallback; no database migration is needed.

## Verification

- Valid envelopes produce the typed result and readable specialist activity.
- Malformed or incomplete JSON is marked as failed/invalid output; it is not silently relabeled as grounded prose.
- Legacy conversation state without an envelope still renders its original summary.
- Machine-gated axis values must belong to the planner's allowlist.
- UI changes use the visual review gates in the README.

## Delegated decisions

Presentation spacing and concise field labels may be tuned within the existing Sara visual system. Do not add bordered cards or colored pills. Do not claim schema validity proves truth.
