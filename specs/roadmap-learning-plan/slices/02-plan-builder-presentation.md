# 02 — Plan builder presentation

## Contract

Allow users to add one role and multiple skills/best-practice tracks in a presentation-first builder. Make selection counts, role replacement, and track removal obvious.

## API seam

`LearningPlanBuilder` receives the canonical catalog, saved selection, a selection-change callback, and a callback to open a selected source roadmap. It does not own local storage, content, graph construction, or progress.

## Human-visible deliverable

An integrated, responsive Builder view reachable from the Roadmaps screen. It has clear Role, Skills, and Best practices sections, category-aware selection controls, selected summary/removal, and a quiet route to review/save the current plan. Search and category filters remain available.

## Visual variable and review crop

Judge selection hierarchy and information density. Review the full Roadmaps viewport plus crops of the role selector and multi-track selection summary at desktop and mobile widths. Keep existing category lists and long names readable; other roadmap graph visuals are out of scope.

## Verification

- Manually cover no selection, one role, replacing a role, multiple skills, multiple practices, deselection, keyboard focus, and narrow viewport layout.
- Capture the candidate and run `screenshot-critique` as the final visual acceptance gate.
- Compare against the existing Roadmaps screen using `compare-screenshots` if the baseline capture is available.

## Delegated decisions

The exact number of cards visible per row and whether selection summary sits in a sticky footer or a compact header tray are reversible layout choices, provided the summary remains reachable, unclipped, and visually quiet.

## Must stay green

No role is required to start; the plan can be saved with only skills or practices. One role maximum, multi-selection for tracks, persistent plan summary counts, full keyboard operation, and existing browse/navigation remain intact.

## Feedback that changes this slice

Changing the role limit or combining all tracks into one graph would change the contract and requires a new product decision.
