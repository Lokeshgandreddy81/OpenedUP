# Slice 03 — Safe user interactions

## Contract unlocked

An actionable task plan can expose a Sara-owned checklist inside a composite presentation. The model supplies only bounded step titles and descriptions. It cannot choose an action, callback, command, URL, or component.

## Behavior and ownership

- `kind: "plan"` is distinct from explanatory `kind: "steps"`; the adaptive prompt asks for a plan only for actionable tasks.
- The shared contract accepts one to eight non-empty plan steps and rejects unknown plan and step properties, including model-selected actions.
- Sara renders native checkboxes, an accessible completion count, and the existing neutral editorial card styling. Keyboard Space toggles a focused checkbox; toggling it off is the direct undo operation.
- Completion state lives only in the mounted plan component. It resets when the answer changes or the chat is reopened; the persisted answer remains intact and can be retried. No new persistence or provider action is introduced.
- The backend visual validator and readable-text fallback remain authoritative for malformed plans.

## Verification

- Contract test proves valid bounded plan data is accepted and unknown action properties are rejected at both block and step level.
- `AssistantResponse` integration test renders the plan block through the registered catalog and exposes the checkbox and progress status.
- Playwright test checks keyboard and pointer toggles, progress updates, unchecking, mobile presentation, and reopening the same answer with fresh interaction state.
- Existing retry test continues to exercise the response retry affordance.
- No live provider calls.
