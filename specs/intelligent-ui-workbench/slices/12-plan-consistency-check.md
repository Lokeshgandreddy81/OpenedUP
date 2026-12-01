# Slice 12 — Plan consistency check

## Goal

Present grounded checks for conflicts among a recommendation, budget, timeline, constraints, and dependencies.

## Contract and owner

- Add one bounded `plan_consistency` block and one `PlanConsistencyBlockView`.
- Each check declares its dimension, result (`aligned`, `conflict`, or `not_assessed`), compared fact labels/values, and a concise explanation. Conflicts must include at least two compared facts; not-assessed checks may explain which input is missing.
- The block is a report of checks over explicitly supplied facts. It does not independently calculate unseen budgets/dates or claim the entire plan is consistent when only some dimensions were checked.
- Keep evidence and unknowns adjacent to each check; use neutral text and separators.

## Human-visible checkpoint

The preview shows a budget conflict and a deadline check with both compared values and their supplied basis, plus an unassessed state when required information is absent.

## Verification

- Test bounded checks, statuses, comparison fact requirements, and missing inputs.
- Verify valid and invalid payload behavior through the real composite renderer.
- Capture desktop and 375px mobile output and run `screenshot-critique` last.

## Firewalls

No unsupported consistency guarantees, hidden cross-block joins, inferred dependencies, or automatic plan mutation.
