# Slice 01 — Saved scenario actions

## Goal

Complete the existing calculator-local scenario library with rename and duplicate actions. Browsing and reopening are already supported by the saved list and Restore action.

## Contract and owner

- `RippleCalculatorSurface` remains the sole owner of scenario actions and uses the existing per-message `interactiveUiState` record.
- Rename updates the selected name while preserving its saved inputs. Names remain trimmed, bounded to 40 characters, and unique case-insensitively.
- Duplicate copies a scenario's inputs into a newly named scenario. It respects the existing five-scenario cap and never overwrites the source.
- Preserve old `{ values }` state records and existing `{ values, savedScenarios }` records.

## Human-visible checkpoint

In the calculator preview, browse saved scenarios, rename one, duplicate another, restore a saved option, and verify that names, inputs, and derived results remain correct. Include duplicate-name and capacity states.

## Verification

- Extend `RippleCalculatorSurface.test.ts` for rename/duplicate bounds, persistence, input preservation, name collisions, and capacity.
- Exercise the visible actions through the calculator surface at desktop and 375px mobile widths; verify scenario names and actions wrap without horizontal overflow.
- Run `screenshot-critique` as the final visual check. Final captures are in `../assets/`; mobile rows align totals consistently and present the four actions as large two-column buttons.

## Firewalls

No server storage, project integration, cross-chat library, new storage key, or derived-result persistence.
