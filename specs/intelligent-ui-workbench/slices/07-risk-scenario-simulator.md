# Slice 07 — Risk scenario simulator

## Goal

Let users compare explicit “if this risk occurs” scenarios for budget, finish date, and outcome.

## Contract and owner

- Add one bounded `risk_scenario` composite block and one `RiskScenarioBlockView`.
- A block names one risk, an optional reported qualitative likelihood, an optional baseline budget and ISO calendar date, and 1–4 named scenarios.
- Each scenario may declare a finite budget delta, non-negative calendar-day delay, outcome text, and assumptions. It may omit any dimension that was not supplied.
- The view computes total budget only when baseline and delta are both present; it computes projected finish date by adding calendar days only when both baseline date and delay are present. Show qualitative likelihood as supplied and never convert it into a probability or score.
- Scenario selection is local to the block and is not persisted. No saved-scenario library or project state is added.

## Human-visible checkpoint

The preview switches between named conditional scenarios; it shows baseline and scenario outcomes together, and only declared cost/date inputs produce calculated totals or finish dates. Missing dimensions remain plainly unreported.

## Verification

- Test date addition, omitted baseline/delta behavior, negative cost deltas, and calendar-day boundaries.
- Add contract and answer-to-render coverage, including invalid payload fallback.
- Capture desktop and 375px mobile output and run `screenshot-critique` last.

## Firewalls

No probability math, risk score, expected-loss calculation, inferred mitigations, or schedule graph. User-entered simulation state is transient.
