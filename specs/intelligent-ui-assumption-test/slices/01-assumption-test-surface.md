# Slice 01 — Contract, renderer, and fixture

## Goal

Show one assumption and a small experiment with criteria the user can check without implying Sara has run it.

## Contract and owner

- Add `PresentationAssumptionTestBlock` to the shared composite block union and a strict Zod schema in `packages/contracts/src/types/intelligentUi.ts` and `packages/contracts/src/schemas/intelligentUi.ts`.
- The block has a title, one assumption, conversation basis, proposed experiment, suggested timebox, what to observe/record, 2–5 ordered steps, 1–4 observable success criteria, 1–4 contrary-evidence criteria, 1–4 guardrails, and a next-decision prompt.
- Keep each text field bounded (title 160, assumption 240, basis 300, experiment 400, timebox 120, observation 300, step title 120/body 300, criterion/guardrail 240, next decision 300 characters). Step IDs are unique and 1–64 characters. Unknown object keys are rejected.
- The `AssumptionTestBlockView` is static. Label the timebox as suggested and label criteria as proposed before the experiment. Do not add step checkboxes or completion persistence; existing `plan` remains the owner for task checklists.
- Register the block in `CompositePresentationRenderer.tsx`, add a deterministic `assumption-test` preview fixture, and test through `AssistantResponse`.

## Verification

- Schema tests cover valid shape, missing observation/success/contrary-evidence criteria, bounds, duplicate step IDs, unknown keys, and malformed lists.
- Consumer test verifies the assumption basis, steps, proposed criteria, suggested label, and adjacent prose. Invalid blocks retain surrounding prose through the existing error path.
- Inspect desktop and 375px mobile preview. Long step and criterion text must wrap without horizontal page overflow.

## Firewalls

No execution, progress tracking, chat submission from controls, persistence, external data, metrics, scores, probabilities, or recommendation ranking.
