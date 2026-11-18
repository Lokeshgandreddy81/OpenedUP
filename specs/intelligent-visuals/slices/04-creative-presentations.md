# 04 — Creative presentations

## Contract

Sara chooses how to explain a concept from the learning goal, evidence,
learner level, and feedback in the conversation. She can combine visual and
written elements into one cohesive presentation. Existing visual payloads are
available rendering tools, not an exhaustive topic-to-format decision table.

## API seam and owners

- `packages/contracts/src` owns one bounded declarative composition contract,
  its block types, and validation limits.
- `backend/src/domains/chat/application/tools.service.ts` owns the decision
  policy. It lets Sara vary presentation form and respond to rejected formats
  without requiring a second generation pass.
- `intelligentUiResolution.ts` owns normalization and validation; the
  dispatcher routes the canonical composition to one presentation renderer.
- The renderer uses React/SVG primitives and existing component renderers. It
  never evaluates generated HTML, JavaScript, or arbitrary SVG.
- Charts show only user-supplied or transparently derived values. If no
  quantitative evidence exists, Sara chooses a conceptual visual or prose.

## Review surface

Review a conceptual architecture question, a question with an explicit data
table, a request to change a disliked visual, and malformed output. Confirm the
composed answer reads in order, chart values trace to the input, legacy formats
still dispatch, and prose survives rendering failure. Capture the resulting
chat visual and run an unprimed `screenshot-critique` as the final visual gate.

## Decision budget

Sara controls block ordering, emphasis, and the composition that best explains
the idea. The renderer controls safe layout, accessibility, and responsive
behavior. The schema remains bounded and declarative; exact internal component
names and small cosmetic choices remain implementation details.
