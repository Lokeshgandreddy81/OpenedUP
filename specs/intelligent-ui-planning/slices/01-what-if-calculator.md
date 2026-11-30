# Slice 01 — Assumption-aware what-if calculator

## Goal

Extend Sara's existing local calculator so a user can vary bounded inputs and see the assumptions next to the resulting scenario estimate.

## Contract

- Add optional `assumptions` (up to 8 strings of at most 300 characters each) to the existing calculator payload.
- Add optional input control metadata with `number` or `slider`; absent metadata means the existing number-only control.
- Slider mode renders a native range input paired with a numeric input. Both use the same validated min/max/step and the same local state value.
- Keep the existing `expression` grammar and evaluator. No `eval`, new operators, functions, or model-supplied actions.
- Timeline example: remaining effort in person-days divided by team capacity in person-days per work-week; result label identifies estimated work-weeks. The assumptions explicitly state constant capacity, divisible work, and omitted dependencies, holidays, and critical-path effects.
- Preserve old calculator shapes and their existing persisted local state behavior.

## Verification

- Contract tests prove optional metadata bounds and reject malformed controls or assumptions while accepting legacy payloads.
- Pure evaluator fixture pins the hand-computed effort/capacity result and changes predictably when either input changes.
- Frontend pipeline test verifies both controls stay synchronized, output changes locally, assumptions and result are visible together, reset restores defaults, and the old number-only surface still renders.
- Browser review checks mobile and desktop layout; run the spec's screenshot-critique gate.

## Firewalls

No calendar scheduling, arbitrary expression features, external data, automatic save of changed values into chat messages, or claims that the simple ratio is a full project schedule.
