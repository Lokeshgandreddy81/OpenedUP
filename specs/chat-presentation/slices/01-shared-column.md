# 01 — Shared column and reading rhythm

## Contract

The transcript content and the visible composer surface share a maximum 900px
desktop width and the same responsive gutters. Assistant prose has a readable
line length and clear heading, paragraph, and list rhythm; visual blocks can use
the full content column.

## Owners and seam

- `ChatMessages` owns the transcript column and scroll padding.
- `ChatInput` owns its composer and starter-prompt surfaces.
- A shared CSS token/class in `frontend/src/index.css` owns the content measure
  and responsive gutter arithmetic; do not duplicate max-width arithmetic in
  component Tailwind strings.
- `.assistant-markdown` owns prose measure and vertical rhythm. Keep tables,
  code, math, and intelligent visual renderers independently full-width within
  the shared column.

## Verification

- Confirm the inner composer edge aligns with assistant content at 1440px,
  1024px, 768px, and 390px viewport widths.
- Confirm landing composer and starter prompts use the same grid.
- Inspect prose, headings, nested lists, inline/display math, long links, and
  code fences; long content must not widen the page.
- Run frontend typecheck and build. Capture the shared-column shots and run
  `screenshot-critique` as the last visual check.

## Out of scope

No changes to user-bubble alignment, sidebar geometry, answer content, or chat
scroll-follow behavior.
