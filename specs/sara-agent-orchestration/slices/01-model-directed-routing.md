# Slice 01 — Model-directed routing

## Contract

For full chat requests in automatic mode, Sara's coordinator decides whether to answer directly or delegate to a swarm. A swarm decision returns a validated plan used by execution; it must not be followed by a second planning call. `swarmMode: off` and voice bypass this decision. `swarmMode: swarm` always plans a swarm. Simple greetings and concise factual questions remain direct by coordinator choice.

## API seam and ownership

Use the existing `agentSwarmOrchestrator.ts` and injected `SwarmLlmDeps` provider seam. Replace `shouldActivateAgentSwarm`'s prompt regex as the automatic route owner with a typed route result, for example `{ mode: "direct" } | { mode: "swarm", goal, specialists, planningFallback }`. The caller in `chat.service.ts` consumes that one result in both stream and non-stream paths. Keep explicit request mode/voice policy host-owned. No new public HTTP event or UI is required in this slice.

The planning prompt must return a bounded JSON schema containing `mode` and, only for `swarm`, a goal and 2–4 distinct specialist assignments. Validate all fields and uniqueness. A malformed coordinator response follows a documented safe behavior and visible fallback metadata; it must never fabricate that a model chose to delegate.

## Verification

- Extend `agentSwarmOrchestrator.test.ts`: direct model route, swarm route with validated plan, explicit `off`, explicit `swarm`, voice bypass, malformed JSON/schema, duplicate or underspecified assignments, abort propagation, and exactly one coordinator planning request before specialist calls.
- Exercise both `processChat` and `processChatStream` with injected provider fixtures so route choice reaches the actual consumer.
- Run the focused backend tests and typecheck. Do not run unrelated test suites for this slice.
- No visual artifact is produced in this slice.

## Decisions delegated

Internal function and type names are reversible. The coordinator prompt wording and compactness may be tuned if it preserves the exact route contract. Provider/model-specific fallback policy is delegated only within the invariant that normal chat remains available and no unrun swarm is displayed.

## Must stay green

Direct chat, forced swarm, voice, model abort, presentation finalization, and streaming/non-streaming response contracts.

## Human feedback

No blocking review is needed. Any preference about automatic swarm latency/cost can revise later tuning, but this slice proceeds with one bounded coordinator call for full automatic-mode requests.
