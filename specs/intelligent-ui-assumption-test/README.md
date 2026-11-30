# Sara assumption test planner

## Next Agent Prompt

Status: implemented and verified on `codex/assumption-test-planner`, based on `codex/project-health-check` at `13da1389` (2026-11-30). The feature turns one chat-grounded assumption into a small, static experiment proposal with observable evidence for and against it. The user reviews and performs any experiment. No execution, spending, outreach, project writes, or plan persistence is supported.

### Checklist

- [x] [Slice 01 — Contract, renderer, and fixture](slices/01-assumption-test-surface.md)
- [x] [Slice 02 — Explicit request routing](slices/02-assumption-test-routing.md)

## Goal

Help a user test one uncertain project assumption with a small, observable experiment. The planner states which assumption came from the conversation, proposes bounded steps, explains what evidence would count for or against it, and identifies what to decide afterward.

## Decisions and boundaries

- Use only an assumption and context already present in the current chat or supplied attachments. If none is clear, ask a concise prose clarification instead of inventing one.
- The plan is a suggestion for the user to review. Sara does not execute steps, contact participants, spend funds, change project state, or report results.
- Keep the suggested experiment small and reversible. Do not propose tests involving medical/legal/financial decisions, safety-critical systems, destructive changes, private data, external outreach, unapproved spending, or material effects on another person. With those stakes, offer only a discussion checklist or ask for qualified review. Use existing resources; never invent a cost or approval limit.
- Make the decision rule explicit before the experiment: observable success evidence, contrary evidence, and the next decision. Do not present a proposed threshold as observed fact or statistical certainty.
- Render a static, bounded `assumption_test` block through the existing composite contract. No plan persistence or new state owner.
- Preserve surrounding prose when the block is invalid; existing composite fallbacks remain authoritative.

## Implementation slices

1. **[01 — Contract, renderer, and fixture](slices/01-assumption-test-surface.md).** Add the strict bounded block, static Sara-native renderer, contract/consumer tests, and desktop/mobile preview fixture.
2. **[02 — Explicit request routing](slices/02-assumption-test-routing.md).** Route explicit requests to test an assumption through the existing chat prompt; cover grounding, safe limits, insufficient context, generic planning near-misses, and prose preservation.

## Verification gates

- Contract tests pin counts, text limits, unique IDs, required observable criteria, unknown-key rejection, and unsafe or missing fields.
- Consumer tests exercise the actual `AssistantResponse` path and preserve adjacent prose when a block is invalid.
- Backend cross-stage tests use deterministic provider fixtures; no live-model output is required.
- Inspect the fixture at desktop and 375px mobile widths and run the screenshot-critique skill on the final visual candidate.
- Run workspace typecheck, full tests, build, and `npm run verify:intelligent-ui`.

## Verification result

- Workspace typecheck, complete workspace test suites, production build, and `npm run verify:intelligent-ui` passed.
- The adaptive prompt remains under its tested 3,200-word cap.
- Desktop and 375px screenshots show clean wrapping with no horizontal overflow. The shared jump-to-latest control was repositioned within the mobile gutter so it no longer covers card text. Secondary serif labels remain intentionally muted and readable.
- Focused checks also passed for schema validation, the `AssistantResponse` consumer, and backend cross-stage routing.

## Deferred

Experiment execution, participant messaging, project/task creation, budget or calendar integration, experiment-result capture, statistical analysis, multi-assumption plans, and automatic project health updates.
