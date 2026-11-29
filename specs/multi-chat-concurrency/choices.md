# Multi-chat implementation choices

This ledger records implementation decisions that were not fully specified by the task. It is grouped by verdict, with the least certain items first.

## Needs user review

### Temporary chat transcript stays in memory while switching modes

- **When:** Run-manager integration.
- **The choice:** Keep the temporary chat transcript when the user turns Temporary Chat off and back on during the same open chat window. For example, if a temporary response is still streaming and the user opens a saved chat, returning to Temporary Chat can show that response; the messages stay only in memory and are cleared on account reset. The alternative is to clear the transcript as soon as Temporary Chat is toggled off, which preserves the old “disappear when you leave” wording but means the user cannot reattach to the background result.
- **The gap:** The task requires non-blocking switching but does not say whether temporary chats participate or how their “disappear when you leave” behavior should interact with background runs.
- **The reach:** This affects privacy expectations and whether temporary background output remains visible in the current window. Provisional choice: preserve it for the open window; reverse by clearing temporary messages when leaving the mode if that better matches product intent.
- **Verdict:** needs-user; preserving reattachment is the reversible call that best matches the concurrency goal.
- **Confidence:** low.

### Stream orchestration remains in the mounted ChatWindow callback

- **When:** Run-manager integration.
- **The choice:** The feature store owns run state and abort controllers, while the existing `ChatWindow` send callback still owns the async request flow and conversation-cache writes. A user can switch between conversations because those switches update state without unmounting `ChatWindow`; the E2E test keeps both streams open during this navigation. The unbuilt alternative is moving the whole request executor and its cache/persistence effects into a service whose lifetime is independent of the view component.
- **The gap:** The task says to move active SSE execution above `ChatWindow`, but the existing stream routine depends on many chat-specific callbacks and state setters; the visible requirement is switching without abort or bleed.
- **The reach:** If a future route change unmounts `ChatWindow`, run state/controllers survive but the component's message-cache updates may not. Provisional choice: accept for in-window conversation switching; extract the executor before making runs survive component unmounts.
- **Verdict:** needs-user; this preserves the existing stream/persistence path and passes the requested switching behavior, but is narrower than a fully component-independent executor.
- **Confidence:** low.

## Unsound

None identified in the audited implementation choices.

## Sound

### Draft keys use UUIDs and promote with the existing conversation response

- **When:** Run-manager integration.
- **The choice:** Give a new unsaved chat a key such as `draft:<uuid>`, then move its active run entry to the real conversation ID when the create request returns. If the user has already opened another chat, promotion updates the original chat's identity while leaving the viewport on the chat they selected. The alternative is using timestamps or always selecting the newly created conversation, which can collide or steal focus.
- **The gap:** The task required stable draft keys and promotion but left the exact UUID format to implementation.
- **The reach:** Every future unsaved chat flow must preserve the draft-to-server mapping and conditional selection rule.
- **Verdict:** sound; it satisfies the explicit promotion and no-viewport-hijack invariants.
- **Confidence:** high.

### Keep the three-run cap in both client and server

- **When:** Run registry and server admission slices.
- **The choice:** Refuse a fourth client run and show an inline notice; separately reject a fourth server stream for the same user with HTTP 429. If a client is stale or another tab sends requests, the server still protects its process. The alternative is trusting only the browser, which cannot control other tabs or clients.
- **The gap:** The task required a cap on both sides but did not prescribe whether a blocked client should silently discard or preserve the user's input.
- **The reach:** Future client changes must keep the run count and server contract aligned; server configuration can vary per deployment, while the client cap remains three.
- **Verdict:** sound; rejected reservations do not change the existing runs, and the UI explains how to free a slot.
- **Confidence:** high.

### Reuse response lifecycle events for exact server slot release

- **When:** Server cap slice.
- **The choice:** Release each admitted slot on the response's `finish`, `close`, or `error` event and guard release so only the first event changes the count. For example, a normal response may emit both `finish` and `close`; the counter drops once. The alternative is decrementing only on successful completion, which leaks capacity on disconnects and failures.
- **The gap:** The task describes guaranteed cleanup and client disconnect handling; the repository already releases using response lifecycle events.
- **The reach:** All streamed endpoints using this middleware inherit the same release contract; tests must preserve idempotent release and per-user counts.
- **Verdict:** sound; the existing event boundary covers normal completion, disconnect, and response errors without changing route ownership.
- **Confidence:** high.

### Keep persistence conversation-scoped and avoid a schema migration

- **When:** Audit and persistence verification.
- **The choice:** Continue writing messages under `(user_id, conversation_id)` and use concurrent appends for different conversations. If one user streams in Chat A and Chat B, each repository append retains its own conversation ID. The alternative is introducing a shared per-user sequence or lock, which would create unnecessary cross-chat coupling.
- **The gap:** The task required checking concurrent persistence and allowed stopping if a schema migration was necessary; repository inspection showed conversation-scoped transactions and uniqueness.
- **The reach:** New writes must retain the captured conversation ID instead of looking up whichever chat is selected later.
- **Verdict:** sound; a same-user concurrent append test confirms the two histories remain separate and ordered.
- **Confidence:** high.

### Keep run state in memory and clear it on account changes

- **When:** Run registry slice.
- **The choice:** The module-level store owns only live run state; it is not persisted across reloads. On sign-out or account change, all controllers abort, entries and aliases clear, and identity-scoped writes receive an aborted signal. The alternative is restoring live run state after reload or retaining state across identities, which could show stale output or cross-account data.
- **The gap:** The task requires immediate logout cleanup but does not ask for browser-reload recovery.
- **The reach:** A future reload-resume feature would need a separate authenticated server protocol; the current store must remain identity-scoped.
- **Verdict:** sound; unit tests verify all signals abort, entries/aliases clear, and the previous identity cannot reserve a run.
- **Confidence:** high.
