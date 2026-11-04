# Chat polish

## Next Agent Prompt

Status: six polish slices are implemented, typechecked, build-verified, and reviewed in Safari locally (2026-11-04). Keep all work unpushed until the user asks to ship.

Review [slices 05–06](slices/05-immediate-response.md) and
[technical formatting](slices/06-technical-response-formatting.md) for the
response lifecycle and rendered-content contracts. Preserve the existing
scroll-follow and jump-to-latest behavior, retry semantics, whole-answer copy,
attachment preview/lightbox behavior, and compact borderless chat styling. Keep
this update local; the user has not asked to push or deploy it.

No chat persistence schema changes or data migrations are intended. Keep
follow-up suggestions ephemeral and separate from persisted `actionChips`.
“Continue from this” must fill the composer for user review; it must not send or
mutate conversation history on click. Upload progress must report real
file-level stages and must not invent byte percentages.

### Checklist

- [x] [01 — Scan and turn states](slices/01-scan-and-turn-states.md): date
      dividers; keep jump-to-latest and the newest-only thought glow.
- [x] [02 — Selected passage actions](slices/02-selected-passage-actions.md):
      copy selected text or prepare a continuation prompt in the composer.
- [x] [03 — Follow-up suggestions](slices/03-follow-up-suggestions.md): show
      compact suggestions only below the newest completed answer; allow dismissal.
- [x] [04 — Attachment progress](slices/04-attachment-progress.md): report file
      preparation and image upload stages without false percentage progress.
- [x] [05 — Immediate response](slices/05-immediate-response.md): show the
      assistant state with the sent message, reuse its row while streaming, and
      settle all terminal paths without duplicates or stuck spinners.
- [x] [06 — Technical formatting](slices/06-technical-response-formatting.md):
      render inline/display math and group numbered steps with their descriptions.

## Existing contracts

- `ChatMessages` owns message presentation, scroll-follow, and action affordances.
- `ChatWindow` owns sending, retries, conversation history, and remote uploads.
- `ChatInput` owns draft text, attachment previews, file reading, and submission.
- `AssistantResponse` owns Markdown rendering and streaming presentation.
- `actionChips` remains reserved for backend-provided actions such as Connect API
  Key. New suggestions are UI-only and are not stored in conversation metadata.
- Selection continuation calls the existing draft-prefill path with a fresh
  nonce. Submission remains the user's explicit action in the composer.
- One optimistic assistant row owns the entire response lifecycle. ChatWindow
  inserts and mutates it; ChatMessages only reflects its current state.
- Thinking and responding are distinct labels driven by the existing
  `isThinking`/`isResponding` state; completion continues to show the elapsed
  thought duration.

## Review map

Check the chat at both a short thread and a long thread. Confirm date dividers
appear only when the local calendar date changes, the jump button still respects
manual scrolling, and only the latest completed assistant thought has a glow.
Select assistant prose and code to check the selection toolbar placement,
keyboard access, copy behavior, and composer prefill. Confirm suggested prompts
do not appear on historical answers or error/stopped turns, and can be dismissed.
For multi-file preparation and image uploads, confirm the status names the real
file/stage and clears when the work finishes. Use `screenshot-critique` as the
last check for visual captures before accepting them.

## Decisions

- Use date dividers as the first long-chat scan cue; topic classification is out
  of scope because the conversation data has no reliable topic boundary.
- Do not add new persistence metadata for follow-ups or progress.
- A selection toolbar offers “Copy selection” and “Continue from this”; the
  latter places a contextual prompt in the composer for review.
- Retry and whole-response copy already exist; retain their behavior instead of
  adding duplicate controls.
- Keep the existing live Thinking and Responding phases; only refine the
  latest-only completed-thought treatment in this bundle.
