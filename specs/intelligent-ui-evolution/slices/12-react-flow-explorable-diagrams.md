# 12 — React Flow explorable diagrams

## Why

Structured diagrams carry explicit nodes, relationships, labels, and direction. Rendering that graph as a static image makes larger explanations hard to inspect on a phone or with keyboard navigation. React Flow supplies the canvas interactions; Sara retains the contract, layout, node presentation, and control styling.

## Boundary

Only Sara's validated structured diagram block uses this canvas. Dagre continues to place nodes from the declared graph. React Flow adds pan, zoom, fit-to-view, and keyboard focus; it does not let the learner edit graph data, connect nodes, invoke actions, or execute model-supplied code. Narrow canvases switch to a top-to-bottom layout so the full sequence remains readable. React Flow's attribution stays visible.

Mermaid remains on its existing renderer because its authored diagram syntax and editing/preview behavior are a separate product surface. This slice does not add search, external resources, or grounding.

## Ownership

The structured block renderer lives in `frontend/src/features/chat/components/intelligent-ui/CompositePresentationRenderer.tsx`; browser coverage lives in `frontend/e2e/comparison-workspace.spec.ts`. The existing `@xyflow/react` dependency is reused.
