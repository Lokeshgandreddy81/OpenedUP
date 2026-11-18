# Chat presentation

## Next Agent Prompt

Status: implementation in progress; last updated 2026-11-05. Continue the two
presentation-sizing slices below. Preserve existing unpushed chat,
thinking-progress, and intelligent-visual work in the current tree. Keep
transcript ownership in `ChatMessages`, composer ownership in `ChatInput`,
Markdown ownership in `AssistantResponse`, and visual sizing in the existing
renderers. New presentation composition and new-turn scroll anchoring are owned
by [Sara learning presentations](../intelligent-visuals/README.md); that newer
scope supersedes this plan's earlier restriction on content and scroll changes.

### Checklist

- [ ] [01 — Shared column and reading rhythm](slices/01-shared-column.md)
- [ ] [02 — Table fit and small-screen reading](slices/02-table-fit.md)
- [ ] [03 — Chart scale](slices/03-chart-scale.md)
- [ ] [04 — Diagram scale and label clarity](slices/04-diagram-scale.md)
- [ ] [05 — Streaming layout stability](slices/05-stream-stability.md)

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
