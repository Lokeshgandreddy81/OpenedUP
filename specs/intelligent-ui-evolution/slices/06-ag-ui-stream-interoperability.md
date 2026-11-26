# Slice 06 — AG-UI stream interoperability

## Goal

Let Sara's existing chat stream consumer read the narrow AG-UI 1.0 lifecycle and assistant-text event subset without changing Sara's endpoint, renderer, or saved message format.

## Accepted subset

- One run per response: `RUN_STARTED`, then assistant text message start/content/end events, then `RUN_FINISHED`; `RUN_ERROR` is surfaced as a readable request failure.
- Validate the protocol version, run/thread IDs, message ordering, and matching message IDs. A malformed or truncated AG-UI run fails visibly instead of being reported as a successful answer.
- Continue accepting Sara's existing `token`, `done`, `progress`, and `error` SSE events unchanged. Reject streams that mix Sara and AG-UI event families.
- Ignore unsupported AG-UI state, tool, reasoning, activity, and subagent events; this reader does not execute tools or apply agent-authored state.
- Keep the existing front-end components, readable text fallback, persistence, and Sara visual style.

## Verification

- `frontend/src/app/api/chatApi.test.ts` covers successful lifecycle/text assembly, ordering errors, message and run ID mismatches, a truncated run, readable `RUN_ERROR`, ignored unsupported state/tool events, and unchanged Sara SSE behavior.
- No SDK or other dependency is added. Sara does not emit AG-UI events or switch transports in this slice; this is an ingress compatibility adapter only.

## Reference

- [AG-UI 1.0 lifecycle events](https://docs.ag-ui.com/spec/1.0/events/lifecycle) defines run start/finish/error and step boundaries.
- [AG-UI 1.0 text events](https://docs.ag-ui.com/spec/1.0/events/text-messages) defines the message start/content/end sequence and message IDs.
- [AG-UI project](https://github.com/ag-ui-protocol/ag-ui) describes the event-based protocol and its transport bindings.

## Deferred

Multi-run replay, state snapshots/deltas, tool calls, activity, reasoning, subagents, cancellation/resume, server-side AG-UI emission, and transport adoption need separate slices. Do not treat this bounded reader as full AG-UI support.
