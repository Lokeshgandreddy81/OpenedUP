# Slice 02 — Multi-step decision guide

## Goal

Extend the existing one-question clarification pattern with a fixed, bounded flow that makes selected answers visibly affect a set of options and presents their trade-offs together.

## Contract and behavior

- Add a distinct `decision_guide` composite block. Do not reinterpret or expand the existing `questionnaire` payload.
- Allow 2–5 uniquely identified ordered questions, 2–4 unique choices per question, and 2–4 uniquely identified options.
- The guide payload contains 2–4 options `{ id, title, summary }` and 2–5 ordered questions `{ id, question, description?, choices }`. Each choice `{ id, label, effects }` declares exactly one bounded effect `{ optionId, impact: "supports" | "tradeoff", text }` for every option. Reject duplicate or dangling IDs and incomplete option coverage.
- Render one question at a time with native Sara controls, Back/Next navigation, and a final option-by-option summary showing base option descriptions plus effects selected by the user's answers.
- Keep selections in component state; no conditional question generation or score calculation. Submit the selected Q&A transcript only from the final explicit Continue action through the existing chat callback.
- Invalid guide content follows the current structured-render fallback while surrounding prose remains visible. Existing questionnaire blocks behave exactly as before.

## Verification

- Contract tests cover limits, ID uniqueness, effect coverage, unknown fields, and the legacy one-question fixture.
- Frontend consumer tests cover progress/navigation, preserved answers on Back, selected effects in the summary, explicit Continue submission, and no callback before Continue.
- Browser review checks keyboard focus, readable summary, and mobile layout; run the spec's screenshot-critique gate.
- Backend tests cover guide selection only for planning/decision requests and preserve ordinary-prose behavior.

## Firewalls

No generated code, arbitrary branching, ranking/scoring, automatic recommendation, tool execution, network requests, or saved guide answers.
