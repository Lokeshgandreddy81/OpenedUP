# Orchestration implementation choices

## Slice 2B

### The Anthropic adapter uses the existing provider transport directly

- **Scenario:** A specialist needs to request a workspace tool. The normal Anthropic chat loop owns its own multi-turn tool execution and includes tools that parallel specialists must not use. This implementation sends one provider request through the existing HTTP transport, then returns control to Sara's swarm session to decide the next step. The alternative was adding swarm flags to the general chat loop, which would couple specialist safety to unrelated chat behavior.
- **Gap:** The spec required an Anthropic single-turn adapter but did not prescribe whether to reuse the provider's internal loop or call its transport.
- **Reach:** Future provider adapters can share the single-turn contract without changing the regular chat loop.
- **Verdict:** Sound. The adapter preserves an existing external transport boundary while leaving orchestration policy with the swarm session.
- **Confidence:** High.

## Slice 2C

### Evidence IDs are scoped to the observing specialist slot

- **Scenario:** Parallel specialists can share one underlying read through the run-scoped coalescer. A model may also guess another slot's predictable ID. The ledger therefore issues IDs within each slot and creates an observation record for every slot that receives the result, including coalesced hits. Claim validation requires a successful record owned by the same slot.
- **Gap:** The slice spec required runtime-issued IDs and validation, but did not explicitly define whether IDs were global or slot-scoped.
- **Reach:** A tool result may be reused without allowing cross-slot citation. Evidence provenance stays aligned with the specialist that actually saw it.
- **Verdict:** Sound. Predictable IDs are safe only when paired with a runtime ownership check.
- **Confidence:** High.

### Empty tool results count as findings, not tool failures

- **Scenario:** `search_files` returns zero matches. Its `empty` result is valid negative evidence and must not trigger a failure-gap verifier signal. The failure trigger fires only when a specialist attempted calls and all ended in `failed` or `aborted`.
- **Gap:** The trigger spec said "tool failure gap" but did not specify the status aggregation rule.
- **Reach:** Follow-up slices should preserve this distinction for future read-only capabilities.
- **Verdict:** Sound. A successful empty search differs materially from an unavailable tool.
- **Confidence:** High.

### Partial evidence uses a whole-record 4,000-character budget

- **Scenario:** Released or timed-out specialists may have useful records, but their excerpts must not crowd out completed findings in Sara's synthesis prompt. The formatter includes whole records up to a shared 4,000-character cap and omits records that do not fit.
- **Gap:** The spec asked to cap partial evidence but did not prescribe truncating individual records versus omitting them.
- **Reach:** Keeps synthesis context bounded while retaining citation-complete evidence records.
- **Verdict:** Sound. Whole-record inclusion avoids presenting a clipped excerpt as a complete artifact.
- **Confidence:** High.

### Telemetry stores only the downgrade count

- **Scenario:** Tool source labels, excerpts, and evidence IDs are needed in runtime synthesis and validation, but not in telemetry. Telemetry reports only the numeric count of tool-evidence claims downgraded for missing valid references.
- **Gap:** The slice introduced grounding while inheriting the existing text-free telemetry rule.
- **Reach:** Later tool telemetry can measure grounding quality without capturing user workspace contents.
- **Verdict:** Sound. Runtime evidence remains separate from aggregate telemetry.
- **Confidence:** High.

### The final envelope request starts with fresh context

- **Scenario:** After Anthropic returns tool-use blocks, the specialist needs to format its result as JSON with no tools attached. Replaying the old transcript can make Anthropic reject a tool-use history without matching tool declarations. The implementation starts a fresh request containing the assignment and successful bounded findings; the alternative was replaying the transcript with an empty tool list.
- **Gap:** The implementation prompt clarified a provider API constraint not represented in the earlier session contract.
- **Reach:** This keeps the wrap-up path portable to future providers and avoids resending raw tool transcripts.
- **Verdict:** Sound. A fresh no-tools request cannot contain dangling tool-use blocks.
- **Confidence:** High.

### Workspace tools activate only for registered provider sessions with readable files

- **Scenario:** A user selects a provider with no swarm tool adapter or starts a conversation with an empty workspace. The request follows the existing text-only path; it does not attach useless tool schemas or ask a specialist to discover an empty directory. The alternative was enabling the capability globally and letting each agent discover that it cannot help.
- **Gap:** The current registry now includes Anthropic, Gemini, and OpenAI-compatible adapters. Each catalog model must explicitly advertise upstream tool support; custom OpenRouter model selections retain their configured tool-capable path.
- **Reach:** Additional providers and capabilities can be enabled independently after their adapters and evidence paths are ready.
- **Verdict:** Sound. Capability availability reflects both provider support and actual workspace data.
- **Confidence:** High.

### Provider protocols stay behind the single-turn adapter seam

- **Scenario:** Gemini and OpenAI-compatible tool use must not move provider-specific messages, cancellation, or tool-loop ownership into the swarm orchestration layer.
- **Choice:** Keep loop ownership, cancellation, evidence registration, and tool-free wrap-up in `SwarmToolSession`; translate each provider's tool-call protocol inside its adapter. Malformed OpenAI-compatible argument JSON is ignored safely rather than throwing and failing the whole swarm.
- **Reach:** Adapters remain independently testable, while non-tool-capable catalog models continue on the text-only path.
- **Verdict:** Sound as a local provider-parity increment. Real-provider Preview validation remains required before rollout.
- **Confidence:** Medium.

### Partial successful tool results are included directly in Sara's synthesis dossier

- **Scenario:** A specialist reads one useful file, then is released or fails during its next operation. The orchestration layer retains successful runtime results and includes them in Sara's dossier so the already collected evidence is usable. The alternative was discarding everything when the specialist promise rejected.
- **Gap:** The spec required preserving partial evidence but did not specify its synthesis transport before the EvidenceLedger slice.
- **Reach:** Slice 2C must replace these interim runtime results with validated evidence references without changing the promise that useful work survives cancellation.
- **Verdict:** Sound as an interim 2B behavior; the later evidence-ledger slice owns stronger provenance validation.
- **Confidence:** Medium.

### A fully failed tool slot uses the specific tool-gap trigger

- **Scenario:** A specialist's report can fail because every attempted tool call failed or aborted. The verifier should identify the concrete missing evidence source with `tool_failure_gap`, without duplicating that same slot as generic `partial_coverage`. Other failed or timed-out slots still count as partial coverage.
- **Gap:** The two triggers overlap when a tool-dependent specialist cannot produce a report.
- **Reach:** Keep verifier reasons specific so metrics distinguish unavailable evidence from unrelated specialist failure.
- **Verdict:** Sound. Empty search results remain valid findings and do not count as tool failures.
- **Confidence:** High.

## Slice 2D

### Workspace tools stay behind an explicit runtime flag

- **Scenario:** The Anthropic adapter and filesystem tools pass deterministic tests, but have not yet completed a real-provider Preview smoke run. Workspace inspection therefore requires `SWARM_WORKSPACE_TOOLS_ENABLED=true`; an unset value keeps all requests on the Phase 1 path.
- **Gap:** Provider support alone does not establish production readiness for tool schemas, cancellation, citations, or serverless filesystem behavior.
- **Reach:** Preview can enable the path for controlled validation without changing default production behavior; enabling production remains an explicit rollout action.
- **Verdict:** Sound. The flag is checked before preflight or adapter setup.
- **Confidence:** High.

### The telemetry logger has its own compact projection

- **Scenario:** The in-memory telemetry record supports orchestration and tests, while the structured logger has a stricter stdout line budget. The sink projects the record into compact fields, omits null object fields and the derivable total token count, and drops zeroed tool counters when tools are unavailable.
- **Gap:** Production logger bindings and long model identifiers can make the real line materially larger than a bare fixture suggests.
- **Reach:** Keep the Pino test bound to production-like logger bindings and the exact serialized byte count; the compact projection remains the log transport contract.
- **Verdict:** Sound. The production-like worst-case fixture serializes to 2,228 bytes, below the 2,500-byte target.
- **Confidence:** High.

### Tool activity is transient; settled cards keep only an aggregate summary

- **Scenario:** A specialist can execute several workspace calls, but saving every start and finish event into the terminal chat state would recreate the coordination chatter removed in Phase 1. The live state therefore holds one replaceable activity row per specialist, and the terminal state drops those rows while retaining a bounded count summary on the specialist card.
- **Gap:** The slice required live status and persistence cleanliness but did not specify how the existing event stream should be projected into final state.
- **Reach:** Archived tool-less runs remain valid because the summary is optional; current activity is rendered only while the specialist is running.
- **Verdict:** Sound. Runtime progress and durable chat history serve different purposes and use different projections.
- **Confidence:** High.

### Tool telemetry is aggregate and privacy-bounded

- **Scenario:** Per-call logging would exceed the Vercel stdout budget on a multi-specialist run and could expose workspace content. Telemetry therefore keeps only bounded numeric counters and a coarse workspace-size bucket; tool details remain in the runtime evidence ledger and user-facing UI only.
- **Gap:** The telemetry schema specified no per-call arrays and required the real logger line to stay below its transport limit.
- **Reach:** Future tool capabilities must add only aggregate counters unless the logger transport budget is deliberately changed and revalidated.
- **Verdict:** Replaced by the compact log projection above after a production-like fixture measured 3,558 bytes before compaction.
- **Confidence:** High.

### The application logger is injectable only through its destination

- **Scenario:** A test needs to observe the exact serialized line that production Pino writes. The logger factory accepts a writable destination but retains the application's level, redaction, and serializer settings; the alternative was testing a hand-built JSON object that bypasses logger behavior.
- **Gap:** The previous telemetry test checked `JSON.stringify` only and did not prove the production logger retained nested fields or emitted at `info` level.
- **Reach:** Future serialization tests can exercise the production logger configuration without redirecting global stdout.
- **Verdict:** Sound. The test measures the actual logger output while keeping runtime configuration centralized.
- **Confidence:** High.
