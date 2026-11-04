# 01 — Visual choice

## Contract

Sara uses prose by default and emits a visual only when it improves the
explanation. When a visual is appropriate, she chooses its form based on the
question's information structure and supplied facts.

## API seam and owner

`backend/src/domains/chat/application/tools.service.ts` owns the existing
intelligent-UI instruction block. Improve its selection rubric in place; do not
add another prompt owner or a second message-generation pass. The UI fence or
payload type remains the explicit output contract consumed by the frontend.

## Selection rules

- Plain prose for direct definitions, short factual answers, or cases without
  real data/relationships to clarify.
- Comparison table for categorical properties across multiple entities.
- Chart for supplied or transparently calculated numerical data: bar for
  categories, line/area for ordered change, scatter for paired numeric
  relationships, and pie/doughnut for a small part-to-whole set.
- Gantt for schedules with start/end intervals; array stepper for algorithm
  walkthroughs; lifecycle for process states and transitions; pipeline for
  ordered technical stages.
- Mermaid for relationships, dependencies, or branching flow that does not
  fit a specialized interactive visual.
- Never invent data to justify a chart. Keep the explanatory prose independently
  useful if the visual is omitted or fails.

## Review and verification

Inspect prompt language against representative questions with and without
visualizable information. Run typecheck/build and manually review a chart,
comparison, process diagram, and simple prose answer.

## Decisions delegated

Use concise wording consistent with the surrounding system prompt. Do not change
supported payload types or renderers in this slice.
