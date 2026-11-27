# Slice 06 — Nonblocking supervision

## Contract

Supervisor checks are a best-effort optimization. A specialist worker records its own result and resolves without awaiting supervision. Once all specialists settle, the phase closes synchronously, aborts any supervisor request, and rejects any late decision before it can mutate state.

## Seam and ownership

`agentSwarmOrchestrator.ts` owns the running specialist set, one serial supervision queue, a dedicated linked `AbortController`, and the `phaseClosed` fence. The specialist phase remains the only owner of specialist completion. Existing `ChatSwarmState` and SSE contracts do not change.

## Verification

- A controllable provider keeps supervision pending while specialists finish; synthesis begins without waiting for that call and the supervisor signal is aborted.
- A provider that ignores abort and returns a late release decision cannot overwrite a completed result or append an update.
- Queued reviews skip once the phase is closed; the provider sees only the first supervisor call.
- Existing early-release behavior still aborts a live specialist and retains the release reason.
- Distinguish live abort from already-settled targets in slice 07 telemetry; never discard a completed report because a late release was proposed.
- Run the focused orchestrator test file and workspace typechecks.

## Status

Implemented 2026-11-28. Focused orchestrator tests pass (14/14); all workspace typechecks pass. Detached checks are serial and have a terminal rejection handler.

## Delegated decisions

Internal queue and map naming remain implementation details. Do not add a public supervision state or wait for the queue before synthesis.
