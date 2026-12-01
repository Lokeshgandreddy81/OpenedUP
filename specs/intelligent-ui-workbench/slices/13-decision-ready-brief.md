# Slice 13 — Decision-ready brief

## Goal

Present a concise decision brief with options, recommendation, evidence, open questions, and next step.

## Contract and owner

- Add one bounded `decision_brief` block and one `DecisionBriefBlockView`.
- Include a supplied recommendation, 2–4 options with concise trade-offs, evidence items with source and qualitative support, open questions, and one next step. Evidence and questions may be empty only when the block explicitly says no evidence or open questions were supplied.
- This is a read-only snapshot in the current chat response, not a new decision store. Keep each statement attached to supplied source or clearly label it as an open question.
- Use a compact section hierarchy that remains scannable on a 375px screen.

## Human-visible checkpoint

The preview presents the full brief in one view, with recommendation first, then options, evidence, open questions, and next step; omitted facts are not fabricated.

## Verification

- Test list bounds, missing evidence/questions, and qualitative evidence labels.
- Verify the actual composite answer-to-render path and prose preservation around valid/invalid blocks.
- Capture desktop and 375px mobile output and run `screenshot-critique` last.

## Firewalls

No extra persistence, automatic decision recording, invented citations, scores, or background analysis.
