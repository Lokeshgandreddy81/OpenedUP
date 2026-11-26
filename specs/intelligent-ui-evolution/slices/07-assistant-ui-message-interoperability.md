# Slice 07 — assistant-ui message interoperability

## Goal

Make Sara's existing message store adaptable to assistant-ui's `ExternalStoreRuntime` message converter while keeping Sara's chat state, persistence, and visual renderer in control.

## Accepted subset

- Map Sara `ChatMessage` values to a structural `ThreadMessageLike` subset containing stable `id`, `role`, text content, and optional `createdAt`.
- Map the same text-only shape back to Sara messages. Preserve Markdown and Sara visual fences as plain text so Sara's current renderer continues to own their interpretation.
- Reject system roles, attachments, malformed timestamps, and non-text assistant-ui parts. Never silently discard image, tool, or other structured content.
- Keep assistant-ui as a host integration option; do not install its runtime or render its components in Sara's chat.

## Verification

- `frontend/src/features/chat/components/assistantUiMessageAdapter.test.ts` covers ID/role/timestamp/content round-trip, adjacent text-part concatenation, and fail-closed handling for unsupported roles, attachments, tool/image parts, and invalid timestamps.
- The local chat preview supports `?case=assistant-ui`, which projects a Sara composite response through the assistant-ui message shape and back into Sara's existing `ChatMessages` renderer.
- No dependency is added.

## Reference

- [assistant-ui ExternalStoreRuntime](https://www.assistant-ui.com/docs/runtimes/custom/external-store) documents `convertMessage` and `ThreadMessageLike` for connecting an existing message store.
- [assistant-ui custom runtimes](https://www.assistant-ui.com/docs/runtimes/custom/overview) describes the external-store path for apps whose chat state is already owned elsewhere.

## Deferred

assistant-ui runtime installation, UI primitives, attachments, tool/reasoning parts, branching, thread-list actions, and replacing Sara's existing chat shell are outside this slice.
