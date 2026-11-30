# Sara project planning interactions

## Goal

Make interactive planning useful for exploring uncertainty and weighing options. The first what-if scenario is a project timeline estimate based on remaining effort and weekly team capacity. A decision guide asks a fixed sequence of questions, shows how the chosen answers affect each option, and summarizes the trade-offs.

The user selected project planning, specifically timeline and team capacity. Existing chats and serialized calculator/questionnaire payloads must continue to render.

## Decisions and boundaries

- Extend the current `ripple_calculator` contract with optional assumptions (up to 8 strings, each at most 300 characters) and input-control metadata. Existing payloads remain valid and keep number-input behavior unless a slider control is explicitly declared.
- Render slider inputs as a native range control paired with a numeric input, so users can adjust continuously or enter a precise value. Both controls share one value and the existing bounded arithmetic evaluator remains the only calculator engine.
- The example estimate uses remaining person-days divided by team capacity in person-days per work-week. Label the result as an estimate in work-weeks and show assumptions beside it: capacity stays constant, effort is divisible, and dependencies, holidays, and critical-path effects are excluded. The result is a scenario, not a schedule commitment.
- Keep calculator edits in the existing per-message interactive state store. Do not change old calculator state behavior or serialized messages.
- Add a distinct `decision_guide` composite block; preserve the current single-question `questionnaire` schema and submit behavior unchanged.
- A guide contains 2–5 ordered questions, 2–4 choices per question, and 2–4 predeclared options. Each question choice declares a bounded human-readable effect for every option, marked as supports or trade-off. The renderer only reveals those declared effects for selected answers; it computes no scores or model-authored recommendations.
- Keep guide answers in component state. Show a final option-by-option trade-off summary and submit the selected question/answer pairs only through the existing `onSelectSuggestion` callback after an explicit user action. No tools, network calls, or generated actions.
- Shared contracts own validation. The existing calculator surface owns numeric controls and outputs; a single decision-guide renderer owns step navigation, answer state, and trade-off presentation.
- Preserve surrounding prose when structured payload validation or rendering fails. No new runtime, package, persistence format, migration, or compatibility wrapper.

## Slices

1. **[01 — Assumption-aware what-if calculator](slices/01-what-if-calculator.md).** Add optional assumptions and an explicit slider input mode to the existing bounded calculator. Keep old calculator payloads unchanged. Add a project timeline/team-capacity fixture, retain the current evaluator and state owner, and verify the actual answer-to-render path.
2. **[02 — Multi-step decision guide](slices/02-decision-guide.md).** Add and render a separate bounded guide block with fixed questions, complete option effects, local back/next navigation, final trade-off summary, and explicit chat submission. Keep existing questionnaire payloads unchanged.

## Verification gates

- For every visual slice, inspect desktop and 375px mobile output. Run the `screenshot-critique` skill as the fresh-eyes visual gate. When comparing against an existing appearance, use `compare-screenshots`; there is no supplied inspiration image or external visual baseline for this work.
- The calculator's Reset action is intentionally disabled at its defaults and becomes available after an input changes; a fresh visual review flagged the default-state contrast, which reflects this disabled state.
- In the guide preview, ChatMessages' existing “Jump to latest” floating control is partly clipped at the right viewport edge. Fresh review confirmed it does not overlap the decision guide's footer after the footer spacing fix; this existing control is outside these slices.
- Contract and pure calculation tests must pin valid defaults, finite/ranged values, unique IDs, complete option effects, malformed/unknown data rejection, and legacy payload fixtures.
- Frontend consumer tests must exercise the actual answer-to-render path, synchronized slider and number inputs, recalculated output, visible assumptions, guide navigation/backtracking, selected effects, final summary, explicit submission, and preserved legacy questionnaire behavior.
- Backend cross-stage tests must cover project-planning format selection and ordinary prose near-misses without relying on live model output.
- Finish with `npm run typecheck --workspaces --if-present`, `npm run test --workspaces --if-present`, and `npm run build` as required by the repository instructions.

## Deliberately deferred

Calendar dates, holiday calendars, task dependencies, critical-path calculations, resource leveling, probabilistic estimates, external project-system integrations, dynamic question branching, score/rank algorithms, automatic recommendations, persisted decision-guide answers, and model-selected actions.
