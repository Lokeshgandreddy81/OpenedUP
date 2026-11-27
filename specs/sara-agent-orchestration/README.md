# Sara agent orchestration

## Next Agent Prompt

Status: orchestration layer implemented on 2026-11-27. Coordinator routing, parallel specialist sessions, peer reviews, reciprocal handoffs, cancellation, final synthesis, and a `runAgentSession` adapter seam are in place. Shared contracts and the panel accept tool lifecycle events and preserve them in archived state. The default adapter remains text-only; tool execution is intentionally left for the upcoming tool implementation. Verification: backend 417 passed/1 skipped, frontend 263/263, contracts 92/92, typecheck and build passed, Intelligent UI verifier 28/28. A dedicated swarm HTTP/SSE run and visual review of the activity rows remain outstanding.

Next pickup: attach the tool runtime to `runAgentSession`, emitting `onToolEvent` transitions with stable toolCallIds. Then prove one prompt through HTTP/SSE and review live and archived states at desktop and 375px. Do not claim identical behavior until the tool adapter and visual checks pass.

Global checklist:

- [x] Replace keyword-only swarm activation with coordinator-selected direct/swarm routing for full chat; explicit `swarmMode` and voice behavior remain authoritative. ([slice 01](slices/01-model-directed-routing.md))
- [x] Ensure one owner emits truthful run, specialist, review, handoff, synthesis, failure, and cancellation states across stream and non-stream calls. ([slice 02](slices/02-lifecycle-truth.md))
- [x] Make explicit review edges and handoffs inspectable and ensure synthesis uses only returned reports and review messages. ([slice 03](slices/03-review-handoffs.md))
- [ ] Refine live and archived UI to show actual assignments, arriving reports, review transitions, failures, and coordinator synthesis in Sara's visual system. ([slice 04](slices/04-visible-workflow.md))
- [ ] Prove the one-prompt end-to-end flow with deterministic provider fixtures and browser evidence. ([slice 05](slices/05-end-to-end-proof.md))

The orchestrator now creates a stable sessionId per specialist and calls the `runAgentSession` adapter with isolated prompt/messages, cancellation, streamed report updates, and an `onToolEvent` callback. The default adapter uses a separate provider call and does not execute tools. A future tool runtime can be connected behind this seam without changing scheduling, SSE projection, handoffs, synthesis, or panel state. This is session isolation at the orchestration boundary, not a separate OS process. No provider data, environment flags, production settings, commits, or pushes are part of this work.

## Goal and boundaries

For a normal full chat turn, Sara's coordinator chooses whether the request should be answered directly or decomposed. When decomposed, Sara plans distinct roles, starts their work in parallel, records real results and failures, runs explicit cross-review/handoffs, then streams one synthesized answer. The UI shows the live run and preserves its final report. Simple questions remain direct; voice and explicit `swarmMode: off` stay direct; explicit `swarmMode: swarm` forces decomposition.

Keep the current shared request and SSE protocol compatible where possible. Keep `packages/contracts` as the sole owner of wire state, the backend orchestrator as the owner of run lifecycle, the frontend reducer as the owner of client projection, and `AgentSwarmPanel` as the owner of presentation. Tool implementations plug into the session adapter and must report actual tool activity; the orchestration layer must not fabricate tool events or claim independent OS processes.

## Code reconnaissance

- `backend/src/domains/chat/application/agentSwarmOrchestrator.ts` owns coordinator routing, parallel specialist calls, peer critique and handoff responses, failure states, and streamed synthesis.
- `backend/src/domains/chat/application/chat.service.ts` resolves the coordinator route before provider tool-loop selection in streaming and non-streaming paths.
- `backend/src/domains/chat/http/chat.controller.ts` streams typed swarm events and a terminal `done` snapshot.
- `packages/contracts/src/types/chatProgress.ts` owns the event and state shapes.
- `frontend/src/features/chat/components/thinkingProgress.ts` folds SSE events into live state; `ChatMessages.tsx` mounts live and archived panels; `AgentSwarmPanel.tsx` displays reports and status.
- Existing focused coverage is in `backend/src/domains/chat/application/agentSwarmOrchestrator.test.ts`, `frontend/src/features/chat/components/thinkingProgress.test.ts`, and `AgentSwarmPanel.test.ts`.

Three independent plan drafts agreed that the visible event path and most orchestration phases already existed. The implementation removed regex activation, added terminal failure/cancellation events, added explicit recipient responses for peer handoffs, streams specialist reports, and exposes tool-event/session adapter seams. Remaining risks: the default adapter does not execute tools; coordinator routing adds a model request to full chat; and the panel still needs screenshot review and a full swarm HTTP/SSE browser proof.

## Invariants

1. Every accepted event is grounded in an orchestrator transition or returned provider result; no UI status is inferred from elapsed time or narration.
2. One backend state machine owns the run. SSE and persisted terminal state are projections of that state.
3. A specialist is `completed` only after a non-empty report. A review is complete only after its review result exists. A run is complete only after synthesis returns.
4. Partial specialist or review failure is shown as partial; cancellation and total failure are terminal and do not erase useful completed work.
5. Synthesis can cite only reports and review messages actually present in its dossier.
6. Model-directed routing replaces the keyword regex as the automatic route decision. Explicit request mode and voice constraints remain host-owned.
7. Existing non-swarm answers, response persistence, validation, visual rendering, SSE token protocol, and archived conversations continue to work.

## Slice graph and gates

1. [01 — Model-directed routing](slices/01-model-directed-routing.md): one coordinator decision selects direct response or returns a validated swarm plan. Verify direct, swarm, explicit mode, malformed-plan fallback, and voice paths with an injected provider.
2. [02 — Lifecycle truth](slices/02-lifecycle-truth.md): make the orchestrator's state machine terminal on success, partial failure, total failure, and cancellation; cover both service entry points and the Anthropic early branch.
3. [03 — Review and handoff records](slices/03-review-handoffs.md): define review assignments/edges and result transitions; synthesize only completed evidence; test successful and failed handoffs.
4. [04 — Visible workflow](slices/04-visible-workflow.md): render truthful live and archived activity, including failures and cancellation, with keyboard and mobile behavior checked in the app.
5. [05 — End-to-end proof](slices/05-end-to-end-proof.md): deterministic provider-backed one-prompt flow through HTTP/SSE, reducer, panel, final synthesis, and archive. Run typecheck, tests, build, and Intelligent UI verification.

Each slice preserves existing contracts unless its own seam requires a narrow additive contract change. Re-run the smallest owning gate after each fix. Do not commit or push without a separate user request.

## Visual review gates

Any slice that changes the UI must use `screenshot-critique` as its last visual acceptance check. Since this feature changes the current chat panel, use `compare-screenshots` against the current state for the affected panel/crop. Review the live swarm panel and one archived run at desktop and 375px widths; out of scope for that visual verdict: unrelated chat-shell navigation, composer, and other Intelligent UI surfaces.

## Known issues and limits

- The default session adapter shares the selected provider/model and has no tool executor; a tool-capable adapter is the next integration.
- Multi-call orchestration can approach the existing 90-second chat timeout and incurs extra provider cost.
- A fully automatic model route adds a coordinator request to full chat. Slice 01 must bound its prompt/output and preserve abort behavior.
- Exact concurrent message arrival order is nondeterministic; tests should assert causality and terminal state, not incidental ordering.

## Next Agent Prompt

Connect the upcoming tool runtime to `runAgentSession` and its `onToolEvent` callback. Keep tool execution policy and implementations in that adapter. Then verify live and archived panel behavior, HTTP/SSE events, failure/cancellation, handoffs, and synthesis. Do not commit or push without a separate request.
