# Slice 08 — Recommendation trade-offs

## Goal

Compare each option’s stated benefits, costs, and downsides while reviewing a decision guide.

## Contract and owner

- Extend the existing `decision_guide` option with optional bounded `benefits`, `costs`, and `downsides` text arrays.
- `DecisionGuideBlockView` owns the comparison and shows it in the existing summary step. Existing question effects and legacy guides without the new fields continue to render.
- Keep the guide’s option IDs and current response shape as the single source of truth; do not add a parallel comparison schema.
- Treat each list as supplied prose. Do not compute rankings, weighted scores, or a recommendation from list length.

## Human-visible checkpoint

The summary shows all declared trade-offs side by side on desktop and as readable stacked option sections on mobile; absent lists are labeled as not provided.

## Verification

- Validate list bounds and preserve legacy decision-guide fixtures.
- Test both declared and omitted trade-off fields in the decision guide render path.
- Capture desktop and 375px mobile output and run `screenshot-critique` last.

## Firewalls

No generated pros/cons, score, ranking, or persistence changes to decision history.
