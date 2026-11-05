# 05 — Data in motion

## Contract

For supported flowcharts, the preview can walk each authored connection in
source order. The active edge is emphasized and a small marker follows the
rendered Mermaid path. The status names the endpoints and includes an edge label
only when the source provided one; it does not invent payload semantics.

## Interaction

Entering the mode starts a single pass. Pause/resume, replay, and previous/next
controls remain available in the compact unboxed preview toolbar. Playback stops
at the final connection. Mermaid remains responsible for path geometry and the
bounded graph parser remains responsible for edge identity.

## Verification

Check a branching diagram, labeled and unlabeled edges, a one-edge diagram,
pause/resume, manual stepping, replay at the final edge, and switching tools
during playback. Unsupported Mermaid syntax must not expose this mode.
