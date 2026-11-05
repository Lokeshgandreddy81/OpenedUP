# Diagram learning tools

## Goal

Make Sara's large Mermaid flowchart previews useful for exploration and teaching
without inventing meaning or changing the original answer. The preview remains
the source of truth for interactive selection; the transcript remains unchanged.

## Design constraints

- Preserve existing chat and preview behavior for all supported Mermaid types.
- Use the Mermaid source as the only authority for node and edge relationships.
- Interactive graph tools are enabled only for flowchart/graph syntax that the
  bounded parser can model without ambiguity. Other diagrams retain zoom, fit,
  fullscreen, and minimap behavior.
- Keep role and flow explanations grounded in exact labels and explicit edges;
  never imply a semantic explanation the diagram does not contain.
- Quality checks are structural hints, not a claim that a system design is
  semantically correct. Any source edit is preview-only, explicit, and reversible.
- Follow Sara design metrics: `#0047ff` for active emphasis, readable labels,
  compact unboxed details, no heavy borders or nested cards, and no forced
  shrinking of dense diagrams.
- No backend call, chat payload change, persisted data, or migration.

## Ownership

- `diagramGraph.ts` owns bounded Mermaid source parsing, connection traversal,
  structural diagnostics, and safe direction-only source fixes.
- `MermaidRenderer.tsx` owns Mermaid rendering and source-to-preview handoff.
- `DiagramPreviewContext.tsx` owns the typed preview contract.
- A focused preview interaction component owns selected node/edge, trace,
  presentation steps, and diagnostics. `ChatWindow.tsx` owns only the split-pane
  shell and diagram sizing.
- The original answer and SVG stay independent of preview-only source edits.

## Slices

- [01 — Flowchart graph model and diagnostics](slices/01-graph-model.md)
- [02 — Node inspection and flow tracing](slices/02-inspection-and-tracing.md)
- [03 — Guided presentation](slices/03-presentation.md)
- [04 — Quality review and reversible layout correction](slices/04-quality-and-fix.md)
- [05 — Data in motion](slices/05-data-in-motion.md)
- [06 — Compare two designs](slices/06-compare-designs.md)
- [07 — What-if impact simulation](slices/07-what-if.md)

## Verification

Run typecheck and production build. Review the same features at desktop and
mobile widths when the local backend is available. Include an ordinary flowchart,
branching architecture, cyclic graph, disconnected nodes, long labels, malformed
Mermaid, and a non-flowchart diagram. Confirm unsupported syntax fails closed,
text stays readable, original chat content remains intact, and every action is
keyboard accessible.
