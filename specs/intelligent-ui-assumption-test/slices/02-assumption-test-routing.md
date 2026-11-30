# Slice 02 — Explicit request routing

## Goal

Use the assumption-test block when the user explicitly asks to test a specific uncertainty that is present in the chat context.

## Contract and owner

- Add concise guidance to the existing adaptive UI and tool-format prompts for the exact `assumption_test` fields and bounds.
- Use it only for explicit requests to test, validate, or reduce uncertainty about an assumption. Generic plans, project health checks, what-if calculators, and decision guides keep their existing routes.
- The assumption and its basis must come from current chat or supplied attachments. Keep steps small and reversible; proposed criteria and timebox are suggestions, not observed results.
- Use existing resources. Do not propose experiments involving medical/legal/financial decisions, safety-critical systems, destructive changes, private data, external outreach, unapproved spending, or material effects on others. For those stakes, offer a discussion checklist or ask for qualified review. Never invent a spend/approval limit.
- Do not claim the experiment has run or promise the assumption will be proven. Keep validation/repair and prose fallback unchanged.

## Verification

- Backend cross-stage tests cover explicit grounded requests, no clear assumption, generic project-plan/health/what-if near-misses, schema-valid criteria, safety/limit guidance, and surrounding prose.
- Run workspace typecheck, tests, build, and `npm run verify:intelligent-ui`.

## Firewalls

No agent actions, messages, purchases, project/task writes, experiment execution, or live provider calls.
