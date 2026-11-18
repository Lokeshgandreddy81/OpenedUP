# 03 — Saved plan and continue flow

## Contract

Make a saved plan scannable and actionable: grouped tracks, remove/edit actions, and direct access to each existing roadmap.

## API seam

The saved-plan view consumes `LearningPlanSelection`, canonical `RoadmapCatalogEntry` values, and the same selection-change/open callbacks as the builder. It derives category labels and counts only; it does not synthesize roadmap nodes or progress.

## Human-visible deliverable

A clear overview with a single primary role section and separate Skills and Best practices lists, selected track counts, edit/remove actions, and an “Open roadmap”/“Continue” action for each track. Returning to the overview keeps the current selection.

## Visual variable and review crop

Judge scan order, selected-track grouping, and action clarity. Review the full plan screen and crops for empty/partial and full multi-track states. Prioritize whitespace, hierarchy, and readable long names over dense data packing.

## Verification

- Manually create a plan, refresh, remove a track, change the role, return to edit, and open one custom role, one skill, and one best-practice page.
- Confirm existing source roadmaps retain their current chapter content and progress behavior.
- Capture the candidate and run `screenshot-critique` as the final visual acceptance gate.
- Run typecheck and frontend build for the integrated feature.

## Delegated decisions

Exact microcopy and reversible spacing may be tuned to match the existing roadmap voice. Do not add inferred learning times or aggregate progress without a reliable source.

## Must stay green

Plan selection survives refresh in the same user scope; details open from the existing source pages; edits reflect in the plan immediately; unsupported progress is not represented as zero or complete.

## Feedback that changes this slice

Cloud sync, shareable plan links, multiple saved plans, or a unified dependency graph are explicitly deferred.
