# Slice 02 — Explicit health-check routing

## Goal

Have Sara use the validated project health surface only when the user explicitly asks for a health review and relevant project details are present in the current chat context.

## Contract and owner

- Update the existing adaptive chat and tool visual-format instructions to describe when to use `project_health` and its exact bounded fields.
- Only route explicit requests to review project status, milestones, blockers, schedule risks, or project health. Generic planning, timeline-estimate, and project-idea requests stay on their current formats.
- Use only details in the current chat or provided attachments. Preserve reported states as reported; potential concerns need a concise basis from those details. Do not invent dates, owners, progress, dependencies, blockers, or mitigations.
- When the available context contains no usable project details, return prose asking for them or a `project_health` block marked `insufficient_information` with explicit unknowns. Never return an “on track” conclusion from silence.
- Keep the existing validation and repair path authoritative. If validation fails, preserve authored prose and fall back as it does for other composite blocks.

## Verification

- Extend backend cross-stage tests with explicit health-check intent using supplied project facts, no-plan/insufficient-information input, generic project-planning near-misses, and prose surrounding the block.
- Assert emitted output passes the shared schema and that generic what-if/project-choice requests keep their existing routing.
- Run typecheck, workspace tests, build, and `npm run verify:intelligent-ui`.

## Firewalls

No live provider calls, project API reads/writes, background assessment, unsupported recommendations, or expanded schedule/risk calculations.
