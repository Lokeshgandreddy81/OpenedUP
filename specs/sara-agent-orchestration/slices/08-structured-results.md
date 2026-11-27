# Slice 08 — Structured specialist results

## Contract

Specialists return a compact envelope with machine-gatable signals (`confidence: high|medium|low`, derived `unverifiedAssumptionsCount`, `hasBlockingGap`, and optional planner-defined constrained `axisPosition`) plus `headline`, `conclusion`, `keyPoints`, `assumptions`, and `gaps`. Each key point has a claim, a basis (`user_context|reasoning|assumption`), and confidence. `basis` and confidence are provenance/organization cues, not factual proof. Arrays are bounded to five key points, four assumptions, and three gaps.

The planner may declare non-overlapping specialist `doNotCover` boundaries and an allowed choice enum for a shared decision axis. No code compares free-text claims for semantic contradiction. Only same-axis values constrained by the planner's allowed choices are comparable in TypeScript.

Every provider response passes through three non-failing normalization tiers: validated direct JSON (`strict_json`), repaired/extracted JSON (`repaired_json`), then a prose fallback (`prose_fallback`) that preserves the cleaned response, derives a short headline, and lowers confidence. Invalid axis values are cleared. Runtime parse status is recorded as an enum; model text is never added to telemetry. Downstream prompts receive deterministic Markdown from the validated envelope rather than raw serialized JSON.

## Seam and ownership

The backend owns schema validation, parsing, and prompt formatting. The contracts package owns the optional result shape used in SSE and archived conversation data. Specialist token deltas stay private; the panel renders lifecycle transitions, then a one-line headline and compact signal summary, with the full envelope inside the existing expandable trace. Existing prose-only archived agents remain readable through an explicit legacy fallback; no database migration is needed.

## Verification

- Valid envelopes produce the typed result and readable specialist activity.
- Fenced/noisy JSON is repaired when possible; malformed or incomplete JSON falls back to preserved prose instead of failing the slot.
- Legacy conversation state without an envelope still renders its original summary.
- Machine-gated axis values must belong to the planner's allowlist.
- UI changes use the visual review gates in the README.

## Delegated decisions

Presentation spacing and concise field labels may be tuned within the existing Sara visual system. Do not add bordered cards or colored pills. Do not claim schema validity proves truth.
