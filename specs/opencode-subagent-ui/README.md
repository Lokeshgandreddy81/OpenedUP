# OpenCode-style subagent UI

## Goal

Make Sara's subagent surfaces visually follow OpenCode's shipped task rows and activity indicators, while retaining Sara's richer swarm states, reports, cancellation, and inspector details.

## Source reference

- `/private/tmp/scratchpad/opencode-src/packages/session-ui/src/tools/tool-renderer.tsx` — subagent task row and delegation pill.
- `/private/tmp/scratchpad/opencode-src/packages/session-ui/src/components/basic-tool.css` — row geometry, typography, hover action, and touch behavior.
- `/private/tmp/scratchpad/opencode-src/packages/app/src/session/composer/subagent-bar.tsx` — child-session status line.
- `/private/tmp/scratchpad/opencode-src/packages/app/src/session/composer/region.tsx` — active subagent placement and run status.

## Sara surfaces

- `frontend/src/features/chat/components/AgentSwarmPanel.tsx` — transcript delegation and swarm task rows.
- `frontend/src/features/chat/components/SubagentLifecycleDock.tsx` — live subagent activity near the composer.
- `frontend/src/features/chat/components/AgentInspectorDrawer.tsx` — detailed inspection surface.
- `frontend/src/features/chat/components/ChatMessages.tsx` and `ChatWindow.tsx` — placement and state ownership.

## Invariants

- The UI consumes `ChatSwarmState` as projected; do not infer lifecycle states or change backend contracts.
- Keep Sara's objective, status, evidence summary, coordination history, cancellation, and inspector content available.
- OpenCode task rows navigate to real child sessions. Sara's `ChatSubagentNode` has no child-session ID or route, so row activation continues to open Sara's inspector.
- Keep interaction state in the existing owning React components; share presentation rules only where they remove duplicated markup.
- Match OpenCode's compact task surfaces: 8px inner surface radius, 8px horizontal rhythm, 13px/20px title and subtitle metrics, progress indicator, and hover/focus/touch chevron behavior.

## Slices

1. **Transcript task surfaces** — align delegation, summary, and agent rows with OpenCode's task-tool surfaces. Preserve Sara-specific detail in the inspector and keep each row accessible.
2. **Live activity dock** — align the running subagent affordance and list with OpenCode's quiet composer activity treatment while preserving elapsed time and stop behavior.
3. **Inspector integration and responsive parity** — align the inspector's task identity/status entry with the child-session status-bar language; preserve Sara's resize, mobile focus, and read-only report behavior because no child-session timeline exists.

## Visual gates

- Compare candidate screenshots against the local OpenCode task row and activity states using `compare-screenshots` where equivalent frames exist.
- Run an unbiased `screenshot-critique` on the candidate at desktop and narrow viewports before accepting a visual slice.
- Capture running, completed, failed, and empty/delegating states from the Sara fixture routes.

## Current status

- Source audit, three independent plan drafts, and all three UI slices are complete.
- Unit, typecheck, and Chromium E2E gates pass.
- The production ChatWindow split layout has been visually checked; the isolated fixture's overlay is documented in [visual-review.md](./visual-review.md).
- Sara still opens its report inspector instead of navigating to an OpenCode child session because the current chat contract has no child-session ID or route.
