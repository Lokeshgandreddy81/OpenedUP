# Sara project health check

## Next Agent Prompt

Status: slices 01–02 are implemented on `codex/project-health-check`, based on `codex/saved-calculator-scenarios` at `1922184f` (2026-11-30). The user chose to review details already provided in chat. The read-only block and explicit request guidance are in place. Workspace typecheck, all tests, production build, and `verify:intelligent-ui` passed; the latter includes 37 Chromium smoke tests. Manual preview review showed no clipping at desktop or 375px. A fresh reviewer found low-contrast status pills; the pills were strengthened. A follow-up fresh review could not run because the review agent hit its usage limit. Do not connect project storage or infer dates, progress, or dependencies. Branch commit/push is the remaining handoff step.

### Checklist

- [x] [Slice 01 — Contract, renderer, and fixture](slices/01-health-check-surface.md)
- [x] [Slice 02 — Explicit health-check routing](slices/02-health-check-routing.md)

## Goal

Let users ask Sara to review project milestones, blockers, and risks from details they have already shared in chat. The review should make its stated basis visible and identify missing information that limits confidence.

## Decisions and boundaries

- Use only project details present in the current chat context or supplied attachments. Do not query or mutate the existing project store; it has no milestone, blocker, or risk domain model.
- Render a static `project_health` composite block through Sara's shared schema and existing renderer. Keep all text and enumerations bounded and reject unknown fields.
- Distinguish information reported by the user from potential risks raised by the review. Every potential risk carries a concise basis grounded in provided details. Missing dates, progress, ownership, or dependencies remain explicit unknowns.
- Do not claim a calculated schedule, risk probability, aggregate score, or an “on track” state based on missing data. No automatic tasks, project write-back, integrations, notifications, or generated actions.
- Keep invalid structured output on the existing prose fallback path; preserve neighboring answer text.
- A local preview fixture is demonstration data, not a live model quality result.

## Implementation slices

1. **[01 — Contract, renderer, and fixture](slices/01-health-check-surface.md).** Add the bounded static block, Sara-native renderer, contract/consumer tests, and a desktop/mobile preview fixture.
2. **[02 — Explicit health-check routing](slices/02-health-check-routing.md).** Add concise backend guidance for explicit health-check requests and cross-stage tests for supported details, insufficient information, ordinary project questions, and prose preservation.

## Verification gates

- Schema tests pin valid states, strict bounds, missing-information handling, and rejection of malformed or unknown fields.
- Consumer tests render through `AssistantResponse`, verify status/basis/unknowns, and prove adjacent prose stays visible when the structured block is invalid.
- Backend cross-stage tests use deterministic provider fixtures; do not use live model output to claim correctness.
- Inspect the preview at desktop and 375px mobile widths and run the screenshot-critique skill on the final visual candidate.
- Run the repository's typecheck, full tests, build, and `npm run verify:intelligent-ui` before completion.

## Deferred

Milestone CRUD, project storage changes, integrations, date arithmetic, progress calculations, dependency or critical-path analysis, risk scoring/probability, notifications, task creation, and autonomous remediation.
