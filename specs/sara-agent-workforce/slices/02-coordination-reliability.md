# Slice 02 — coordination reliability

## Contract

The workforce launches the requested specialists concurrently; handoff messages preserve source attribution and context; an individual failure, timeout, or cancellation does not stop or overwrite healthy siblings; settled agent state persists; and the lead synthesizes available results while stating coverage gaps.

## API seam and owner

`dynamicLeadOrchestrator.ts` owns parallel launch, handoff, wait/cancel and synthesis state transitions. `subagentExecutor.ts` owns child execution and handoff messaging. Persistence projection/repository code owns durable run status. Fix only failures demonstrated by the integration tests.

## Acceptance and verification

- A deterministic integration test proves at least two specialists are simultaneously in flight.
- A handoff or targeted follow-up reaches the intended specialist and the returned finding is attributed to that specialist.
- Cancel or fail one worker while another remains active; the survivor completes and its finding reaches synthesis.
- Persist and reload the run; final statuses and handoff history agree with the terminal execution state.
- Retry/timeout/circuit-breaker paths report partial coverage without marking missing work successful.

## Freedoms

Test fixtures and scheduling primitives are delegated. No claim of live provider success may be inferred from mocked providers.

## Must stay green

Existing tests for independent cancellation, provider failure, partial findings, run persistence and handoff validation remain enabled.

## Human feedback that would change this slice

None expected; only changes to the required cancellation or partial-result behavior would alter the contract.
