# Slice 02 — Health overview and risk ordering

## Goal

Make the existing chat-grounded project health report scan quickly and let users sort risks by the likelihood, impact, or urgency explicitly reported in the conversation.

## Contract and owner

- Extend `PresentationProjectHealthBlock` and its strict schema with optional qualitative `likelihood`, `impact`, and `urgency` fields (`low`, `medium`, `high`) on potential risks. Legacy health blocks remain valid.
- `ProjectHealthBlockView` owns the overview counts and risk sort control. Sort one selected dimension at a time, deterministically, with stable source order for ties.
- Render likelihood, impact, and urgency as separate labels. Do not collapse them into a score or imply probability.
- Preserve required risk basis, reported blocker/milestone distinctions, unknowns, and existing signal rules.

## Human-visible checkpoint

The existing health preview presents milestone, blocker, and risk counts at a glance. Users can sort the risk list by each qualitative dimension. Missing dimensions remain “Not reported”; mobile layout wraps cleanly.

## Verification

- Schema tests cover optional legacy fields, valid labels, strict rejection, and risk IDs.
- Consumer tests cover all three sort choices, stable ties, summary counts, and missing dimensions.
- Capture desktop and 375px mobile output and run `screenshot-critique` last.
- Keep health routing grounded and preserve prose fallback.

## Firewalls

No project-store reads/writes, date inference, statistical probability, aggregate risk score, or schedule commitment.
