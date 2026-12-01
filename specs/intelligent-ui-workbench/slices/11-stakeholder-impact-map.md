# Slice 11 — Stakeholder impact map

## Goal

Show which named people or teams are affected by each declared decision and how.

## Contract and owner

- Add one bounded `stakeholder_impact` block and one `StakeholderImpactBlockView`.
- Declare stakeholders by unique ID and name, with optional team/role. Each impact references a declared stakeholder and contains the affected decision or option, a short impact statement, and supplied basis.
- Render a compact accessible list grouped by stakeholder, with a desktop matrix only if the same text stays available to assistive technology and mobile users.
- Preserve statements as supplied; no impact magnitude or stakeholder sentiment is inferred.

## Human-visible checkpoint

The preview groups impacts by named stakeholder and visibly ties each impact to its decision/option and basis at desktop and mobile widths.

## Verification

- Test ID uniqueness, valid stakeholder references, optional role/basis handling, and empty or unknown information.
- Verify through the composite renderer and invalid-payload fallback.
- Capture desktop and 375px mobile output and run `screenshot-critique` last.

## Firewalls

No inferred stakeholder list, sentiment, reach, or impact score. No separate stakeholder database.
