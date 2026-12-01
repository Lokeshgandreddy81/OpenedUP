# Slice 09 — Constraint tracker

## Goal

Keep user-set budget and deadline limits visible and flag typed values that exceed them.

## Contract and owner

- Add one bounded `constraint_tracker` composite block and one `ConstraintTrackerBlockView`.
- Support typed budget constraints with planned and maximum amounts in one declared currency; support deadline constraints with planned finish and deadline as ISO calendar dates; support qualitative constraints with explicit supplied status and basis.
- Derive budget violation only by comparing planned amount with the declared maximum. Derive deadline violation only by comparing two valid calendar dates. Do not infer qualitative status; display its supplied state.
- Missing values render as not assessed. Keep the view read-only and chat-scoped.

## Human-visible checkpoint

The preview shows every declared limit with its plan value, basis, and a plain-language status; exceeding values are easy to spot without color-coded pills.

## Verification

- Test below/equal/over budget, before/on/after deadline, missing fields, and qualitative status rendering.
- Add contract and answer-to-render coverage, including invalid payload fallback.
- Capture desktop and 375px mobile output and run `screenshot-critique` last.

## Firewalls

No currency conversion, date inference, project persistence, or automatic constraint extraction from unrelated prose.
