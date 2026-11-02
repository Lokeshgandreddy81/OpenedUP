# 04 — Attachment progress

## Contract

During file preparation and image storage upload, the user sees an honest
per-file stage or completed count. Do not display a made-up byte percentage.
Existing attachment previews, limits, image lightbox, and retry behavior remain.

## Seam and ownership

`ChatInput` owns file-reading progress from `readChatAttachments`. `ChatWindow`
owns image-storage upload progress because it invokes `uploadBlobForProcessing`.
`ChatMessages` displays ephemeral upload status for the pending user message.
Do not serialize progress state into conversation metadata.

## Visible check

Attach several files and observe the currently prepared filename/count. Send
images and observe an upload stage/completed count on the pending user turn.
Status clears after upload or on failure; no stale status survives a chat or
user switch.

## Verification

- Build the frontend.
- Capture draft preparation and an in-thread upload status; run
  `screenshot-critique` as the final visual check.
- Do not run tests unless the user requests them.

## Delegated decisions

Exact wording and whether the status appears as a short line or compact inline
pill are reversible, provided each label names the current stage accurately.

## Must stay green

Preserve existing user-generation identity guards and blob URL cleanup. Never
report an upload complete before the upload helper resolves.

## Feedback that changes this slice

The user asks for byte-level percentage progress; that would require a separate
upload transport decision and is outside this file-level progress contract.
