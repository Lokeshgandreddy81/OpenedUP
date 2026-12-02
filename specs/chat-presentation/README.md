# Chat presentation

## Next Agent Prompt

Status: complete; last updated 2026-12-03. All five presentation-sizing slices
are implemented and verified. Keep transcript ownership in `ChatMessages`,
composer ownership in `ChatInput`, Markdown ownership in `AssistantResponse`,
and visual sizing in the existing renderers. New presentation composition and
new-turn scroll anchoring are owned by
[Sara learning presentations](../intelligent-visuals/README.md); that newer
scope supersedes this plan's earlier restriction on content and scroll changes.

### Checklist

- [x] [01 — Shared column and reading rhythm](slices/01-shared-column.md)
- [x] [02 — Table fit and small-screen reading](slices/02-table-fit.md)
- [x] [03 — Chart scale](slices/03-chart-scale.md)
- [x] [04 — Diagram scale and label clarity](slices/04-diagram-scale.md)
- [x] [05 — Streaming layout stability](slices/05-stream-stability.md)

### Verification log (2026-12-03)

- Shared column: transcript and composer inner edges measured at 0px delta at
  390, 768, 1024, and 1440px; no page-level horizontal overflow on any width.
- Tables: Markdown table frames compute `overflow-x: auto` and scroll locally;
  mobile card mode renders below 384px. Comparison workspace keeps the option
  and weighted-score columns pinned while criteria scroll, with a visible
  narrow-screen hint.
- Charts: `chart-readability` browser checks pass at 375px (labels legible,
  local chart scroll, no page overflow).
- Diagrams: wide Mermaid diagrams keep a legibility floor and scroll locally;
  composite diagrams refit after the LR→TB narrow-screen re-layout; execution
  pipeline and process lifecycle compact fallbacks render at 390px and their
  desktop diagrams keep labels inside nodes at 1440px.
- Streaming: a manual reading position stayed within 0.1px while a diagram
  settled, the jump-to-latest affordance stayed available, and returning to the
  latest cleared it at 390 and 1440px.

## Goal

Make a long student conversation easy to read at a glance and keep the composer,
answer text, and visual blocks sized consistently across desktop and mobile.

## Constraints

- Preserve current borderless chat styling and user-message treatment.
- Use one shared 900px desktop content measure. Composer and starter-prompt
  shells include responsive horizontal gutters around that inner measure.
- Keep prose comfortable to scan while allowing visualizations and wide data to
  use the full content measure.
- A wide table may scroll inside its own region; it must never create page-level
  horizontal overflow. Keep the existing mobile card mode for intelligent tables.
- Keep SVG aspect ratio and diagram text/connector spacing. Do not force a wide
  diagram to shrink until its labels become unreadable.
- Preserve the existing message data and stream contracts. No migrations.
- Keep all work local until the user asks to push.

## Review map

Review an empty chat with composer, a long answer with headings/lists/math/code,
ordinary and comparison tables, bar and doughnut charts, a Mermaid architecture
diagram and sequence diagram, plus one long answer while streaming. Capture
desktop (1440×900) and mobile (390×844); inspect overflow, alignment, text
measure, label legibility, and scroll anchoring. Use the unprimed
`screenshot-critique` workflow on final candidate captures before accepting the
visual pass.

## Deferred for these sizing slices

- Do not add new chart types, visualization inference, animation, or content
  changes.
- Do not redesign the chat navigation, user bubbles, or composer controls beyond
  the shared alignment and responsive fit.
- Do not alter backend prompts or chat transport as part of this presentation
  pass.
