# Slice 01 — Contract, renderer, and fixture

## Goal

Give Sara a readable, validated surface for a static project health review without adding a project-management data source.

## Contract and owner

- Add a `project_health` member to `CompositePresentationBlock` in `packages/contracts/src/types/intelligentUi.ts` and a strict bounded Zod schema in `packages/contracts/src/schemas/intelligentUi.ts`.
- The block contains a title (max 160 characters), overall signal (`no_reported_concern`, `attention`, `blocked`, or `insufficient_information`), summary (max 500 characters), milestones (0–8), blockers (0–8), potential risks (0–8), and unknowns (0–8).
- `no_reported_concern` means no concern was stated or found in the supplied details; it is not a verified “on track” result. `attention` means the supplied facts include a concern or plausible risk. `blocked` requires a blocker in the supplied details. `insufficient_information` requires at least one unknown.
- Each milestone has a unique ID, title, `reportedStatus` (`planned`, `in_progress`, `complete`, `blocked`, or `unknown`), and optional target-date text (max 64 characters) and note (max 300 characters). Do not calculate whether a date is late.
- Each blocker and potential risk has a unique ID, title (max 160 characters), and concise basis (max 300 characters). A potential risk may include one mitigation (max 300 characters). It does not contain a probability or numeric severity.
- Each unknown is a string of 1–240 characters. IDs are 1–64 characters, unique within their collection, and all objects are strict.
- A single `ProjectHealthBlockView` owns presentation. It labels reported milestone state separately from assessed potential risks and always shows unknowns when present. No interactive state or buttons.
- Register the renderer in `CompositePresentationRenderer.tsx`. Use the existing local preview and `AssistantResponse` consumer test path.

## Verification

- Add contract tests for valid states, bounds, duplicate IDs, malformed fields, unknown keys, and insufficient-information requirements.
- Add consumer tests proving milestones, blockers, risk basis, and unknowns render through `AssistantResponse`, and prose around a malformed block remains visible.
- Add a deterministic `project-health` preview fixture with varied milestones, one blocker, one potential risk, and missing inputs.
- Inspect desktop and 375px mobile layout; verify long text wraps without page overflow.
- Fresh desktop review found milestone status pills too low-contrast. Their backgrounds and text were strengthened; check the revised pills in the final fresh visual review. The primary viewport's 375px preview showed clean wrapping and no clipping.

## Firewalls

No new project entities, persistence, date parsing, schedule arithmetic, risk aggregation, probability, action controls, or backend routing changes in this slice.
