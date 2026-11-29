# Slice 02: ChatWindow projection and draft promotion

## Contract

Move SSE lifetime and abort ownership into the run registry. `ChatWindow` renders only the selected conversation's messages and its run snapshot. Chat switches and New Chat do not abort or disable another run. Stop, dock, thinking panel, composer state, elapsed timer, and errors bind only to the selected run. Sidebar shows running and unread-complete cues. Draft IDs use `draft:<uuid>` and promote atomically with messages and run state; promotion changes selection only if the user remains on that draft. Identity changes abort and clear every run.

## API seam

The registry from slice 01 is the sole owner for lifecycle fields. Existing `consumeChatStream` remains the protocol parser; its callbacks close over one immutable run key and account identity. Persisted messages continue to be keyed by conversation ID in `conversations` state and server APIs.

## Human-visible artifact

Manually run two delayed streams, switch between their conversations, stop one, and return to the other. A sidebar cue marks the background run; the selected chat's composer remains available when idle.

## Verification

- Playwright E2E uses held-open mocked streams to verify New Chat and switching work while runs remain active, each chat keeps its own transcript and stop control, and completing one run leaves the other active. Passed on Chromium and WebKit.
- Registry unit tests cover interleaved run updates, independent stop, draft promotion and late callbacks, unread completion, three-run capacity, and identity cleanup.
- The E2E fixture exercises the existing page UI; it does not test agent swarm events or force `ChatWindow` to unmount during a run.

## Decisions delegated

Sidebar cue styling can reuse the current neutral/dark theme and reduced-motion-safe conventions. No persisted run history is introduced; completed messages remain in conversation persistence.

## Must stay green

Existing agent-swarm dock/pill/popover behavior, stream parsing, and conversation load/save tests.

## Feedback that changes this slice

Only if current conversation state cannot safely own saved messages after a run completes in background; resolve this through the existing conversation API before proposing a database change.
