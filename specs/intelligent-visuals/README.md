# Sara intelligent visuals

## Next Agent Prompt

Status: implementation in progress; last updated 2026-11-04. Continue the
approved improvement to Sara's visual choice, payload validation, and recovery
experience. Start with [slice 01](slices/01-visual-choice.md), then complete
slices 02 and 03. Keep the existing renderers and user-facing visual formats.
Preserve currently accepted payload aliases and wrappers. No stored payloads or
database migrations are involved. Keep the answer prose readable when any
visual is invalid or fails to render. Update this handoff before ending a pass.

### Checklist

- [x] [01 — Visual choice](slices/01-visual-choice.md): make Sara choose a
      visualization only when it fits the instructional content and data.
- [x] [02 — Payload validation](slices/02-payload-validation.md): give
      selection, normalization, and validation one explicit result boundary.
- [x] [03 — Readable recovery](slices/03-readable-recovery.md): preserve the
      answer and provide a useful fallback when parsing or rendering fails.

## Goal

Help Sara select the most useful visual for a teaching response, validate its
payload before it reaches a renderer, and keep the answer usable when a visual
cannot be shown.

## Decisions and boundaries

- The model chooses based on the full question and answer; the client does not
  infer a chart from arbitrary prose. Client type inference is only for explicit
  visual fences and supported legacy payload shapes.
- The backend owns the selection rubric in the existing intelligent-UI prompt.
- The contracts package owns canonical payload schemas and deterministic
  validation results. Validation reports issues; it does not silently invent or
  alter factual values.
- A frontend resolver owns accepted wrappers, fence/type aliases, and mapping
  to canonical payloads. The dispatcher remains the only renderer routing
  boundary.
- One shared Gantt schedule derivation owns computed process rows and averages;
  validation and rendering consume the same result instead of reimplementing
  schedule arithmetic.
- Renderers receive canonical payloads and own display/interaction only.
- `AssistantResponse` owns Markdown sequencing and keeps prose around a visual
  block in the answer. The renderer error boundary is the final recovery layer.
- Preserve supported legacy aliases and incomplete-stream behavior. These
  payloads are ephemeral; no persistence changes or data migrations are needed.
- Simple answers remain prose. A visualization is emitted only when it adds
  clarity, and the explanatory answer must remain understandable on its own.

## Review map

Inspect the system prompt's selection rules and the shared resolver result for
plain prose, comparison, numerical trends, process schedules, algorithms,
lifecycles, pipelines, and relationships. Review validation behavior for a
valid payload, a legacy alias, and a malformed payload. In the chat rendering
surface, inspect valid visuals, parse errors, invalid structured data, Mermaid
render errors, and streaming fences; verify surrounding prose remains visible.

## Risks

- Broad type-name heuristics can misclassify ambiguous phrases. Explicit fence
  types and payload `type` remain stronger signals than shape guesses.
- Validation can reject useful older outputs. Preserve aliases already
  normalized by renderers and report actionable issues before choosing fallback.
- A fallback that repeats the prose can feel noisy. Keep the existing answer in
  Markdown flow; derive a compact summary only when the visual block has no
  usable prose context.

## Verification

Run repository typecheck and production build. Manually inspect valid and
malformed examples through the same response-to-renderer path, plus streaming
and Mermaid failure behavior. Do not accept the slice based only on an isolated
schema parse; verify the dispatcher and chat response consumers.

## Draft synthesis

Three independent plan drafts converged on one frontend resolver, shared
contracts validation, a model-side selection rubric, and answer-preserving
fallback. The implementation is split at those seams. The model owns semantic
selection, contracts own payload validity, and the chat renderer owns recovery.

## Current status

All three approved slices are implemented locally. Typecheck and production
build are the remaining verification steps; no changes have been pushed.
