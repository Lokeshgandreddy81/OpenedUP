# 06 — Technical response formatting

## Contract

Render common inline and display LaTeX as readable math in assistant answers.
Keep technical explanations scan-friendly by joining a numbered step with its
following description and preserving the authored list number. Fall back to the
original formula text when it cannot be rendered.

## Owners and safety

- `AssistantResponse` owns Markdown and math rendering.
- KaTeX runs with `trust: false`; only KaTeX-generated markup enters the DOM.
- Keep code fences, tables, links, intelligent visual dispatch, and persisted
  response text unchanged.

## Verification

- Render inline subscript notation and a fraction, plus a display equation.
- Align display equations with the answer column and keep long equations
  horizontally readable.
- Confirm numbered operation steps read as one compact sequence, with each
  description aligned below its step.
- Confirm malformed math falls back to readable source text.
- Run typecheck and production build; do not add or run tests unless requested.
