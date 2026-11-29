# Multi-agent chat lifecycle

## Purpose

Concurrent conversations and delegated agents need to remain understandable and controllable even when the user switches chats or leaves the chat view. The shipped lifecycle keeps run ownership independent of the mounted chat window, while preserving per-conversation ordering and account isolation.

## Why the state is split

An active response is transport work with a real cleanup boundary: aborting a request does not mean its stream has settled. Keeping that lifecycle in a mounted component loses updates on navigation and can start two turns in one conversation. The run store therefore owns status, cancellation, queue transitions, and stream capacity; the executor owns transport and persistence; the conversation store owns the view-independent transcript snapshot. `ChatWindow` captures a request and subscribes to those stores.

Queued prompts remain transient and conversation-scoped. They are not persisted because they may contain private user input and only need to survive a chat-view switch during the current session. Successful turns drain one queued item after transport cleanup; stopped or failed turns leave the queue for an explicit user choice. Send now waits for the same cleanup boundary and never cancels a sibling conversation.

Delegation is shown from normalized swarm events. Individual matrices exist only while their agent is running, and elapsed time comes from backend `startedAt` metadata. Inspector data stays limited to normalized status, structured results, attributed labels, and sanitized tool summaries; delegated instructions, raw queries, and private reasoning are excluded. Existing owner-authenticated cancellation is reused so the browser cannot cancel another user's swarm.

## Invariants

- A conversation has at most one unsettled stream; different conversations may run concurrently within the existing three-run client and server limits.
- A dispatch keeps its captured conversation key and authenticated owner even when the selected chat changes.
- Account changes abort active controllers, clear queues and transcripts, and reject late writes.
- Only clean completion automatically dispatches a queued prompt; stop and error preserve queued prompts.
- A running-only indicator is removed as soon as its agent settles. Direct-bypass turns do not claim delegation.
- Backend cancellation remains owner-scoped and returns 404 when the swarm is unknown or belongs to another user.
- Production-like Pino swarm telemetry remains below 2,500 bytes.

## Code and behavior checks

The implementation lives in `frontend/src/features/chat/state/chatRunStore.ts`, `chatRunExecutor.ts`, `chatConversationStore.ts`, and `chatRunUiStore.ts`. The user surfaces are composed by `ChatWindow.tsx`, `ChatInput.tsx`, `ChatSidebar.tsx`, `AgentSwarmPanel.tsx`, `SubagentLifecycleDock.tsx`, and `AgentInspectorDrawer.tsx` under `frontend/src/features/chat/components/`.

The run and conversation stores have focused tests alongside their modules. Component and browser behavior is covered by `AgentSwarmPanel.test.ts`, `ActiveRunsTray.test.ts`, `multi-chat-concurrency.spec.ts`, and `agent-swarm-tools.spec.ts`. Backend ownership is covered by `backend/src/domains/chat/http/chat.controller.cancel.test.ts`; the privacy and telemetry-size canary is `backend/src/domains/chat/application/swarmTelemetry.test.ts`. The related concurrency decision record remains in [multi-chat-concurrency choices](../../multi-chat-concurrency/choices.md).

## Implementation decisions

- Individual cancellation uses the owner-authenticated chat route; `startedAt` in the existing swarm events gives the timer a real clock source. No second cancel path or telemetry fields are needed.
- Kept temporary-chat transcripts in memory so they can reattach after `ChatWindow` unmounts without persisting temporary content.
- Store-owned execution and external transcript state are required by the unmount-survival contract; the earlier concurrency choice is recorded in [multi-chat-concurrency choices](../../multi-chat-concurrency/choices.md).
- No target design image was supplied. Task screenshots showed the prior production behavior as bug context rather than a visual target.
