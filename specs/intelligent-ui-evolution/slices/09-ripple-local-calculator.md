# Slice 09 — Ripple-style local calculator

## Goal

Add one bounded interactive tool using Ripple's declarative spec idea while keeping Sara in control of validation, rendering, state, and behavior.

## Accepted subset

- Accept a `ripple` JSON fence with version `1.0` and the host-registered `SaraCalculator` component.
- Accept one to four numeric fields with unique IDs, finite initial values, explicit min/max bounds, and optional positive steps.
- Accept only arithmetic over declared `state.field` values, numeric literals, parentheses, and `+ - * /`; evaluate with Sara's bounded parser, never JavaScript `eval`.
- Keep edits in local React state; calculate the result locally and discard edits when the response unmounts or reopens.
- Render with Sara's native neutral surface, serif heading, accessible number inputs, and responsive layout.
- Reject additional properties, handlers, events, actions, component trees, undeclared state, invalid ranges, unknown fields, divide-by-zero, and malformed expressions.
- Use this path only when the user explicitly asks for a small interactive numeric tool. Otherwise preserve plain text or existing formats.

## Verification

- `packages/contracts/src/utils/rippleSaraCalculator.test.ts` checks adaptation, bounds, actions, state IDs, expression operators, and rejection of function/property execution.
- `frontend/src/features/chat/intelligentUiVisualPipeline.test.ts` checks the actual answer-to-render path and surrounding prose.
- `frontend/e2e/comparison-workspace.spec.ts` checks a local calculation update, range errors, Sara styling, and 375px layout.
- `backend/src/domains/chat/application/intelligentUiCrossStage.test.ts` checks that the Ripple instructions are gated and the fenced payload reaches the output.
- No Ripple runtime or dependency is added; this is a host-catalog adapter inspired by Ripple, not full Ripple compatibility.

## Reference

- [Ripple repository](https://github.com/qbtrix/ripple) describes the versioned JSON UI spec, state bindings, expressions, and event side effects.
- [Ripple state and expressions documentation](https://github.com/qbtrix/ripple/blob/main/docs/expressions.md) documents its expression capability. Sara intentionally accepts a smaller arithmetic subset.
- [Ripple MIT license](https://github.com/qbtrix/ripple/blob/main/LICENSE).

## Deferred

Do not add arbitrary Ripple widgets, bindings, streaming runtime, event handlers, network requests, navigation, or model-selected actions. A larger interactive catalog requires a separately reviewed contract and user stories.
