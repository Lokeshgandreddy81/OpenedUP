# Slice 10 — What changed

## Goal

Show explicit before/after values and supplied reasons when an assumption or plan detail changes.

## Contract and owner

- Extend `intelligence_activity` with a `plan_change` entry category that requires a label, previous value, current value, and optional supplied reason.
- Reuse the activity feed’s source ordering and optional date text; do not create a second change log or persistent history store.
- Preserve existing `analysis`, `assumption_change`, and `recommendation` entries unchanged.
- Render before/after text as a mechanical comparison. The reason remains attributed only when the payload supplies it.

## Human-visible checkpoint

A preview shows a changed budget or assumption with old and new values, optional reason, and no invented chronology.

## Verification

- Test required before/after values, optional dates/reasons, duplicate IDs, and legacy activity entries.
- Verify valid and invalid payload behavior through the real composite renderer.
- Capture desktop and 375px mobile output and run `screenshot-critique` last.

## Firewalls

No diff against hidden history, inferred causality, or background event collection.
