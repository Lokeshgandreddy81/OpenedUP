# 01 — Catalog and plan contract

## Contract

Provide one canonical source for the roadmap picker plus a typed plan selection that enforces one primary role and multiple skills/best-practice tracks. Persist and restore the selection for the current local user scope.

## API seam

- `RoadmapCatalogEntry`: `id`, `title`, `category` (`role | skill | best-practice`), and existing `isNew`/`isPopular` presentation metadata.
- `ROADMAP_CATALOG`: all current entries, grouped or filterable by category while retaining the existing IDs and titles.
- `LearningPlanSelection`: `primaryRoleId: string | null`, `skillIds: string[]`, `bestPracticeIds: string[]`.
- Pure category-aware operations: set/replace role, add/remove skill, add/remove best practice, and validate catalog IDs. The functions are idempotent and keep selected IDs unique.
- Store boundary: load/save a selection under a versioned key scoped by `userId` or an anonymous scope. Parse/serialization stays inside the service; malformed storage and disabled local storage return a safe empty plan.

## Human-visible deliverable

The existing Explorer renders its current catalog from the new canonical source with the same browse and detail behavior. A runnable app remains the visual probe.

## Verification

- Verify all current catalog IDs and titles survive the move and remain unique.
- Verify category constraints, role replacement, multi-track add/remove, unknown ID handling, persistence roundtrip, user scoping, and corrupt storage recovery.
- Run typecheck and frontend build before consuming this seam in the UI.
- No screenshot critique is needed for this non-visual slice.

## Delegated decisions

Internal helper names and whether the catalog is represented as one flat array or category constants are implementation choices. Catalog IDs, category limits, persistence scope, and unchanged standalone behavior are fixed.

## Must stay green

Existing roadmap card search, category filtering, `?roadmap=` lookup, custom page resolution, generic page resolution, and per-roadmap progress storage.

## Feedback that changes this slice

Only a user request for cloud-synced or multiple named plans changes the storage contract; current scope is one local plan per user profile.
