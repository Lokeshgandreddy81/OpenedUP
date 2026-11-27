# Slice 07 — Baseline telemetry

## Contract

Emit one structured, privacy-safe record per swarm run. It contains no prompt, user text, generated role/objective, specialist report, supervisor output, or final answer. Reported token usage remains partial when providers omit usage; estimates never masquerade as reported usage.

## Seam and ownership

The backend orchestrator owns run timing and per-call accounting. The LLM result already provides optional normalized input/output/total tokens. No cached-token field is currently normalized. Add an injectable telemetry sink for deterministic tests and one production structured log event. `supervisionMode` is sampled as active or shadow at run start (20% shadow); tests can pin the mode.

Sample 20% of eligible runs into shadow mode at run start. Shadow mode runs the same supervisor check and records its decision and offset, but never aborts the proposed target. Track provider/model, tool availability, total call count, aggregate reported input/output/total usage, calls missing usage, phase durations, and per-specialist slot/timing/status/usage. Do not include dynamic role names. Track `charsGeneratedBeforeAbort`, `releaseLagMs`, and `runningCountAtDecision`. Distinguish `completed`, `released_aborted`, `released_already_settled`, `released_abort_ignored`, `failed`, and `timed_out`. Measure compute/usage separately from critical-path latency; only an effective release of the final running work can be credited with saved wall time. Keep shadow projections explicitly counterfactual.

Supervisor stats include checks started/completed, checks aborted because all specialists settled, supervisor reported usage, releases attempted/effective, release lag, whether a release shortened the critical path, and supervision blocking-tail time. Blocking-tail time must remain zero.

## Verification

- Active mode can release; shadow mode records the same proposed release and lets the target finish.
- Missing usage increments a missing-usage count and is not treated as zero measured tokens.
- Release after a specialist has settled is recorded as already settled; provider completion after an abort is distinguished from provider rejection due to abort.
- Logged payloads contain no dynamic user or model text.
- Use deterministic mode injection and fake providers; verify aggregation values, not only object counts.

## Kill/keep criteria

Evaluate after 50–100 production runs. Disable active LLM supervision for tool-disabled runs if its reported usage exceeds avoided specialist usage and critical-path savings occur in fewer than 15% of runs. If already-settled and abort-ignored outcomes exceed 40% of attempted releases, add a 4–5 second minimum-remaining-work gate or disable supervision for single-shot runs. Any nonzero supervision blocking tail is a regression. Remove routine peer review if it consumes more than 30% of run tokens.

## Delegated decisions

Do not log dynamic role names or objectives: they may echo user data. Provider/model identifiers are allowed. Cached-token metrics remain deferred until each adapter has a verified source field.
