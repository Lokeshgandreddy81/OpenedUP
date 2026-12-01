# Project task timeline and recommendation conversion

## Purpose

Projects can track ordered task progress and show how completion or delay changes a simple finish estimate. A structured comparison recommendation can become a task after the user reviews and saves it.

## Why this shape

Tasks belong to the existing project snapshot because project edits already use one persistence and account-ownership path. Keeping `tasks` optional lets older project snapshots remain valid without a separate task service, migration, or storage key.

The finish estimate uses serial calendar days because projects do not carry dependency or team-capacity data. The estimate starts from an explicit project date; completed tasks leave the remaining effort. Changing a task to delayed initializes its delay to one day, and saving normalizes a zero delay to one; the projection then uses the saved delay value. It stays a transparent scenario rather than implying a critical path or a committed schedule.

Recommendation conversion is limited to the structured comparison recommendation. The selected option supplies a task title and its rationale supplies the initial details. Users review and edit the draft before saving it to the active project. Ordinary answer prose and the static project health report do not create executable work.

## Invariants

- Project task data has one owner: the project snapshot. UI state does not become a second task store.
- Missing `tasks` and `startDate` remain valid for existing snapshots.
- Dates are calendar values in `YYYY-MM-DD`; duration and delay values are calendar days. Weekends, holidays, dependencies, parallel work, and critical path are not modeled.
- A task is created from a recommendation only through an explicit user action and confirmation. Canceling a draft does not mutate the project.
- Project health reports remain read-only; reported milestones and estimated task progress are distinct data.

## Code pointers

- `ProjectTaskSchema` and `ProjectSnapshotSchema` in `packages/contracts/src/schemas/index.ts` own the persisted bounds and legacy-compatible project shape.
- `projectTaskFinishDate` in `frontend/src/features/projects/components/projectTaskProjection.ts` owns date projection.
- `ProjectProgressTimeline` in `frontend/src/features/projects/components/ProjectProgressTimeline.tsx` owns task controls in the project workspace.
- `RecommendationTaskEditor` in `frontend/src/features/projects/components/RecommendationTaskEditor.tsx` owns the editable draft; `ProjectSessionView` saves it through the existing project update callback.
- `frontend/src/features/chat/comparison-workspace/ComparisonTableSurface.tsx` exposes the structured recommendation action. `frontend/src/features/chat/intelligentUiVisualPipeline.test.ts` and `tests/mobile-project-timeline.spec.ts` cover recommendation gating and project-facing flows. `packages/contracts/src/schemas/projects.test.ts` covers legacy snapshots and task bounds.

## Visual captures

The four full desktop and mobile captures correspond to screenshots emitted by the deterministic Playwright fixture; the four crop files are supplemental crops. The test writes its screenshots to `specs/intelligent-ui-project-tasks/assets/` before archival. The captures document the shipped surface.
