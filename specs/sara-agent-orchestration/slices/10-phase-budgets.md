# Slice 10 — Request-deadline phase budgets

## Contract

Derive phase deadlines from one shared request clock (`requestStartedAt + 90_000`). Keep at least 25 seconds for Sara's synthesis, cap planning at 10 seconds, reserve a 10-second coordination window after specialists, and skip coordination when that minimum window is unavailable. Specialist work consumes the remaining pre-synthesis budget up to 42 seconds; a slow earlier phase automatically reduces later budgets. Each phase gets a linked abort signal and must dispose its timer on early completion.

## Seam and ownership

Chat processing creates the shared clock at request start and passes it through route planning and orchestration. The orchestrator owns per-phase leases and cleanup. The HTTP request signal remains the outer hard stop. Planner timeout selects Sara's direct response; specialist timeout preserves completed envelopes and marks stragglers `timed_out`; coordination timeout proceeds to synthesis; a coordination window below 10 seconds is recorded as `skipped_budget`. Sara's synthesis prompt explicitly discloses timed-out assignment gaps.

## Verification

- A slow planner leaves less specialist time but preserves the synthesis reserve.
- Coordination is skipped and records `skipped_budget` when its minimum window is unavailable.
- Specialist phase deadline aborts unfinished work and preserves completed reports.
- Request timeout remains the absolute outer bound.
- Use deterministic clocks and fake providers; test planning, specialist, and coordination boundaries around 25- and 10-second reserves, parent aborts, and timer disposal.

## Delegated decisions

Budget constants are fixed at 90 seconds total, 25 seconds synthesis reserve, 10 seconds coordination minimum, 10 seconds planner cap, and a 42-second specialist cap unless production telemetry supports a separately reviewed change.
