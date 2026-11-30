# Slice 3 — Inspector status line

## Purpose

Give Sara's inspector a compact status entry modeled on OpenCode's child-session subagent bar.

## Reference behavior

- A quiet 32px line shows the active/completed status, elapsed duration, and agent type with middle-dot separators.
- Status uses a 16px icon/progress indicator; elapsed time is tabular.
- A back action occupies the trailing edge.

## Sara behavior to preserve

- The inspector remains Sara's report preview; it does not become a child-session timeline.
- Back returns to the chat by closing the preview.
- Keep the existing report, cancellation, resize, narrow-screen modal, and focus behavior.
- Preserve Sara's font family.

## Acceptance

- Unit assertions cover the status line, duration, agent type, and return action.
- Playwright verifies focus management and return behavior on mobile and desktop.
