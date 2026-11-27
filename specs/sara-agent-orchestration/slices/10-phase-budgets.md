# Slice 10 — Request-deadline phase budgets

## Contract

Derive every phase deadline from the actual request deadline (`requestStartedAt + 90_000`). Keep at least 25 seconds for Sara's synthesis, cap planning at 10 seconds, and run conditional verification only when at least 10 seconds remain before the pre-synthesis deadline (`requestDeadline - 25_000`). Specialist work consumes the remaining pre-synthesis budget; a slow earlier phase automatically reduces later budgets. The verifier gets a deadline signal and must not consume the synthesis reserve.

## Seam and ownership

The HTTP request boundary owns the absolute deadline and passes it into chat processing and swarm orchestration. The orchestrator derives per-phase abort signals and cleanup. Existing request timeout remains the outer hard stop. On deadline, preserve completed envelopes, mark incomplete specialists as timed out, skip verification if its window is unavailable, and begin synthesis within the reserved window.

## Verification

- A slow planner leaves less specialist time but preserves the synthesis reserve.
- A verifier is skipped when its minimum window is unavailable.
- Specialist phase deadline aborts unfinished work and preserves completed reports.
- Request timeout remains the absolute outer bound.
- Use deterministic clocks and abort-aware fake providers; test boundary values around 25- and 10-second reserves.

## Delegated decisions

Internal deadline helper names remain implementation details. Budget constants are fixed at 90 seconds total, 25 seconds synthesis reserve, 10 seconds verifier minimum, and 10 seconds planner cap unless production telemetry supports a separately reviewed change.
