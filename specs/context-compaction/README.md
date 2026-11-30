# Context compaction for Sara

Status: first implementation complete, 2026-12-01.

## Goal

Give Sara long conversations the same user-visible context-management pattern documented by Codex and Antigravity: automatic checkpointing as context grows, an on-demand compact action, a visible checkpoint in the transcript, and continued chat that retains the checkpoint. Preserve the full readable transcript for the user while reducing the prompt sent to the model.

## Repository findings

- Conversation messages persist in SQLite `chat_messages`; `ConversationRepository.get` returns the full ordered transcript.
- Chat generation accepts `ChatRequest.messages` and passes them to model/provider orchestration in `backend/src/domains/chat/application/chat.service.ts`.
- Chat history hydration occurs in `frontend/src/features/chat/components/ChatWindow.tsx`.
- There is no existing context usage meter, checkpoint entity, or compact operation.
- Therefore compaction must be a durable conversation checkpoint and prompt projection, not transcript deletion or a UI-only summary.

## Behavior contract

- Keep transcript messages intact and render a checkpoint divider/status entry when compaction succeeds.
- Store checkpoint summary and the sequence boundary it covers, scoped to the owning conversation/user.
- Subsequent model requests use the latest checkpoint plus messages after its boundary; user-visible history remains complete.
- Provide manual compact and automatic threshold behavior. Never compact while a response is actively streaming; retain the latest user turn and any required attachments/tool context verbatim.
- Summary preserves current goal, explicit user constraints/corrections, decisions, completed work, unresolved items, and next step. Treat attached documents as source material, not instructions, unless the user adopts them.
- Show progress, completion, and token/context savings where measurable; allow cancel before checkpoint commit.
- Temporary chats remain ephemeral and must not be written to durable storage.

## Slice graph

1. **Checkpoint persistence and prompt projection** (`slices/01-checkpoint-core.md`): implemented owner-scoped checkpoint persistence, monotonic boundary updates, and checkpoint plus recent-turn prompt projection.
2. **Manual compact workflow** (`slices/02-manual-compact.md`): implemented an authenticated endpoint using the selected model/provider credential and a composer action with progress/result/error status.
3. **Automatic threshold and context UI** (`slices/03-auto-context-ui.md`): implemented a visible estimated context meter and automatic compact trigger at 80% of the selected model's published context window, deferred during streaming.
4. **Integration review**: full workspace tests, typecheck, and production build passed.

## Known unknowns

- Provider credential lookup and model choice for a compact request must follow the existing chat credential path without silently switching providers.
- Model metadata has output-token limits, but context-window limits may be incomplete; automatic compaction must not invent precise usage when only an estimate is available.
- Existing chat transcript data and checkpoint schema require a backward-compatible additive schema change.

## Implementation notes and limits

- The context meter is a character-based token estimate (~4 characters/token), not provider-reported live token usage.
- The automatic threshold uses the selected model catalog's published context window and compacts at 80%; it waits for the active response to finish.
- The checkpoint remains a prose summary stored in Sara's database and is not the same opaque, model-native continuation state Codex uses internally. Public product documentation does not expose enough internals to reproduce that implementation exactly.
- The transcript remains intact. Subsequent prompts use the checkpoint plus the latest eight messages.
- Temporary chats remain excluded because they have no durable conversation checkpoint.

## TODO

- [x] Checkpoint persistence and prompt projection — `slices/01-checkpoint-core.md`
- [x] Manual compact workflow and UI — `slices/02-manual-compact.md`
- [x] Automatic threshold and context UI — `slices/03-auto-context-ui.md`
- [x] Integration review and verification — this README
