# 04 — Diagram scale and label clarity

## Contract

Mermaid, execution pipeline, and lifecycle diagrams use the available content
width, preserve their aspect ratio, and keep node text inside nodes with clear
spacing from connectors and labels. Wide diagrams scroll inside their own
region where scaling further would harm readability.

## Owners and seam

- `MermaidRenderer` owns Mermaid SVG styling, aspect ratio, and viewport bounds.
- `ExecutionPipelineRenderer` and `ProcessLifecycleRenderer` own their native
  diagram dimensions and narrow-screen behavior.
- The shared chat width token is only an upper bound; it does not dictate node
  sizing or text placement.

## Verification

- Inspect a wide architecture flowchart, a sequence diagram, an execution
  pipeline, and a process lifecycle at 1440px and 390px.
- Confirm text remains inside nodes, connector labels do not overlap lines or
  each other, and diagram-local scrolling works when needed.
- Capture diagram crops and run `screenshot-critique` as the last visual check.

## Out of scope

No new diagram formats, graph inference, or changes to the educational content.
