# Slice 2 — Live activity dock

## Purpose

Align Sara's running-subagent control and list with OpenCode's composer activity capsule and popover.

## Reference behavior

- The activity capsule is 32px high, 8px radius, and uses a 16px activity indicator with a concise running count.
- Its popover is anchored above the capsule, uses a 10px radius, and keeps the list compact and aligned.
- Each row shows the agent, short description, and tabular elapsed time.
- Stop appears on row hover/focus and stays available with a 44px target on touch.

## Sara behavior to preserve

- Keep the existing select/inspect callbacks, elapsed-time updates, Escape/outside dismissal, and individual cancellation.
- A hidden stop action must not receive pointer input.
- Do not introduce shell/script activity or child-session navigation as part of this UI slice.

## Acceptance

- E2E coverage verifies the live count, row selection, elapsed duration, stop reveal, cancellation, and dismissal.
- Narrow touch controls remain usable.
