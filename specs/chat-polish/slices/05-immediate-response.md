# 05 — Immediate response lifecycle

## Contract

When a learner sends a message, the chat immediately shows the user's message
and an assistant status row. That same assistant row transitions through
Thinking, Responding, and a completed thought, or settles into the appropriate
error/stopped state. No network setup, conversation creation, or attachment
upload should leave an unexplained blank interval after the sent message.

## API seam and owners

- `ChatWindow` owns optimistic insertion, network/stream lifecycle, and updates
  to the assistant row. It must use one ID for all updates to the response.
- `ChatMessages` derives the visible status label from the existing thinking
  and responding flags. It does not create or remove response messages.
- `ChatInput` retains draft, attachment, and submit ownership.

## State transitions

1. On send, append the user message and an empty `isStreaming` assistant message
   in the same local state update (including temporary, new, existing, and retry
   paths).
2. On successful stream headers, update that row in place; do not append a
   second placeholder.
3. When the first content delta arrives, transition the status label from
   Thinking to Responding, freeze the elapsed thought time, and append content
   to the same row.
4. On completion, clear streaming state and show the existing elapsed thought
   indicator.
5. On missing API key, replace the placeholder with the actionable key message.
   On other failures, replace the placeholder in place with the retryable error
   message. On stop, resolve it as stopped even if headers have not arrived.
6. For complex answers, show concise request-specific progress summaries sent
   through the same model stream. For skill/tool-assisted answers, show only
   activity grounded in actual skill or tool execution. Never surface private
   chain-of-thought or imply access to hidden model reasoning.

## Compatibility and firewalls

- Preserve conversation persistence format, retry payloads, attachment
  processing, identity-change cancellation, and temporary-chat behavior.
- Preserve scroll-follow behavior while streaming and user-controlled scroll
  position.
- Keep prompt action controls out of desktop reading flow while preserving
  hover and keyboard-focus access; keep touch controls visible on small screens.
- Do not add a second pending-message state, change backend APIs, or persist
  presentation state.

## Verification

- Run typecheck and production build; do not add/run tests unless requested by
  the user.
- Inspect the response row in Safari or a local browser preview for immediate
  post-send state, first-token transition, completed response, missing-key,
  network failure, and stop-before-headers.
- Check an existing long conversation to confirm auto-follow and manual-scroll
  behavior remain intact.
- If capturing a screenshot, run the unprimed screenshot-critique skill before
  accepting the visual result.

## Decisions delegated

Keep labels concise and consistent with the current status line. Use the
existing animated mark and neutral chat text treatment; only the lifecycle
copy/state should change in this slice.
