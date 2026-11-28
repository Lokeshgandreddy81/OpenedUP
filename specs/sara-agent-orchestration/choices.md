# Orchestration implementation choices

## Slice 2B

### The Anthropic adapter uses the existing provider transport directly

- **Scenario:** A specialist needs to request a workspace tool. The normal Anthropic chat loop owns its own multi-turn tool execution and includes tools that parallel specialists must not use. This implementation sends one provider request through the existing HTTP transport, then returns control to Sara's swarm session to decide the next step. The alternative was adding swarm flags to the general chat loop, which would couple specialist safety to unrelated chat behavior.
- **Gap:** The spec required an Anthropic single-turn adapter but did not prescribe whether to reuse the provider's internal loop or call its transport.
- **Reach:** Future provider adapters can share the single-turn contract without changing the regular chat loop.
- **Verdict:** Sound. The adapter preserves an existing external transport boundary while leaving orchestration policy with the swarm session.
- **Confidence:** High.

### The final envelope request starts with fresh context

- **Scenario:** After Anthropic returns tool-use blocks, the specialist needs to format its result as JSON with no tools attached. Replaying the old transcript can make Anthropic reject a tool-use history without matching tool declarations. The implementation starts a fresh request containing the assignment and successful bounded findings; the alternative was replaying the transcript with an empty tool list.
- **Gap:** The implementation prompt clarified a provider API constraint not represented in the earlier session contract.
- **Reach:** This keeps the wrap-up path portable to future providers and avoids resending raw tool transcripts.
- **Verdict:** Sound. A fresh no-tools request cannot contain dangling tool-use blocks.
- **Confidence:** High.

### Workspace tools activate only for supported Anthropic sessions with readable files

- **Scenario:** A user selects a provider with no swarm tool adapter or starts a conversation with an empty workspace. The request follows the existing text-only path; it does not attach useless tool schemas or ask a specialist to discover an empty directory. The alternative was enabling the capability globally and letting each agent discover that it cannot help.
- **Gap:** The task prescribed Anthropic-first and an empty-workspace gate, but left the exact app wiring conditions to implementation.
- **Reach:** Additional providers and capabilities can be enabled independently after their adapters and evidence paths are ready.
- **Verdict:** Sound. Capability availability reflects both provider support and actual workspace data.
- **Confidence:** High.

### Partial successful tool results are included directly in Sara's synthesis dossier

- **Scenario:** A specialist reads one useful file, then is released or fails during its next operation. The orchestration layer retains successful runtime results and includes them in Sara's dossier so the already collected evidence is usable. The alternative was discarding everything when the specialist promise rejected.
- **Gap:** The spec required preserving partial evidence but did not specify its synthesis transport before the EvidenceLedger slice.
- **Reach:** Slice 2C must replace these interim runtime results with validated evidence references without changing the promise that useful work survives cancellation.
- **Verdict:** Sound as an interim 2B behavior; the later evidence-ledger slice owns stronger provenance validation.
- **Confidence:** Medium.

### The application logger is injectable only through its destination

- **Scenario:** A test needs to observe the exact serialized line that production Pino writes. The logger factory accepts a writable destination but retains the application's level, redaction, and serializer settings; the alternative was testing a hand-built JSON object that bypasses logger behavior.
- **Gap:** The previous telemetry test checked `JSON.stringify` only and did not prove the production logger retained nested fields or emitted at `info` level.
- **Reach:** Future serialization tests can exercise the production logger configuration without redirecting global stdout.
- **Verdict:** Sound. The test measures the actual logger output while keeping runtime configuration centralized.
- **Confidence:** High.
