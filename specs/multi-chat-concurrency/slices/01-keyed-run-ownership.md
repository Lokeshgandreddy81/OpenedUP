# Slice 01: Keyed run ownership

## Contract

Create one feature-owned client run registry that owns each active stream's `runKey`, optional persisted `conversationId`, authenticated owner, controller, status, streamed assistant content, thinking progress, error, start time, and unread-completion bit. The registry supports at most three active runs.

## API seam

Use a chat-specific module with narrow operations to subscribe/read snapshots, reserve a run, promote a draft key atomically, mark completion/error/stopped, stop one run, clear unread when opened, and abort/wipe all runs for a changed identity. A callback must mutate by its captured key. A fourth reservation returns a typed capacity result without changing current runs.

## Human-visible artifact

No UI changes in this slice. A deterministic test fixture drives two run entries as if token and progress callbacks interleave.

## Verification

- Test that interleaved writes remain in their own run.
- Test independent stop, draft promotion preserving full state, unread completion/clear, three-run cap, identity change aborting all controllers and emptying the store.
- Run the focused registry test and frontend typecheck.

## Decisions delegated

Internal store mechanism and naming may follow current frontend conventions. Do not add dependencies or persist active run state across reloads.

## Must stay green

Existing frontend typecheck and chat stream parser tests.

## Feedback that changes this slice

Only a discovered existing run-store primitive or a real need to persist streams across browser reloads changes the seam; neither is currently indicated by the audit.
