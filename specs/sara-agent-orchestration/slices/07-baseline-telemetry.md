# Slice 07 — Baseline telemetry

## Contract

Emit one structured, privacy-safe record per swarm run. It contains no prompt, user text, generated role/objective, specialist report, supervisor output, or final answer. Reported token usage remains partial when providers omit usage; estimates never masquerade as reported usage.

## Seam and ownership

The backend orchestrator owns run timing and per-call accounting. The LLM result already provides optional normalized input/output/total tokens. No cached-token field is currently normalized. Add an injectable telemetry sink for deterministic tests and one production structured log event. `supervisionMode` is sampled as active or shadow at run start (20% shadow); tests can pin the mode.

Resolve `SWARM_SUPERVISION_MODE=auto|active|shadow|disabled` and `SWARM_SHADOW_SAMPLE_RATE` through an injectable policy. `auto` uses a stable FNV-1a bucket from the run ID, with a 20% default shadow rate; identical IDs always resolve to the same mode. Emit through an injected sink and one production structured log event. Sink throws and rejected promises are non-fatal.

Shadow mode is read-only with respect to orchestration: it must not abort specialists, publish progress or release events, append handoff history, or change the synthesis dossier. It records only counterfactual telemetry. Snapshot the target's observed character count when the decision lands, then estimate saved output tokens at target completion. Prefer pre-first-token, observed stream-character ratio, or generation-window ratio; non-streaming duration estimates are labeled as upper-bound fallbacks. Missing reported usage stays null/unavailable. Compute phase counterfactual critical-path savings as the actual maximum specialist end offset minus the maximum of each specialist's earlier decision/end offset.

Track provider/model, tool availability, total call count, aggregate reported input/output/total usage, calls missing usage, phase durations, and per-specialist slot/timing/status/usage. Do not include dynamic role names. Track observed stream characters, first-token offset, release-decision lag, and running count/critical-path outcome. Distinguish `completed`, `released_aborted`, `released_already_settled`, `released_abort_ignored`, `failed`, and `timed_out`. Measure compute/usage separately from critical-path latency; only an effective release of the final running work can be credited with saved wall time. Keep shadow projections explicitly counterfactual.

Supervisor stats include checks started/completed, checks aborted because all specialists settled, supervisor reported usage, releases attempted/effective, release lag, whether a release shortened the critical path, and supervision blocking-tail time. Blocking-tail time must remain zero.

## Verification

- Active mode can release; shadow mode records the same proposed release and lets the target finish.
- Missing usage increments a missing-usage count and is not treated as zero measured tokens.
- Release after a specialist has settled is recorded as already settled; provider completion after an abort is distinguished from provider rejection due to abort.
- Logged payloads contain no dynamic user or model text.
- Use deterministic mode injection and fake providers; verify aggregation values, not only object counts.
- Shadow decisions produce no UI or handoff mutations; abort-phase-close accounting is synchronous and detached sink failures cannot escape.
- Counterfactual token estimates identify their evidence basis, and critical-path math covers multiple shadow releases.

## Kill/keep criteria

Evaluate after 50–100 production runs. Disable active LLM supervision for tool-disabled runs if its reported usage exceeds avoided specialist usage and critical-path savings occur in fewer than 15% of runs. If already-settled and abort-ignored outcomes exceed 40% of attempted releases, add a 4–5 second minimum-remaining-work gate or disable supervision for single-shot runs. Any nonzero supervision blocking tail is a regression. Remove routine peer review if it consumes more than 30% of run tokens.

## Delegated decisions

Do not log dynamic role names or objectives: they may echo user data. Provider/model identifiers are allowed. Cached-token metrics remain deferred until each adapter has a verified source field.
