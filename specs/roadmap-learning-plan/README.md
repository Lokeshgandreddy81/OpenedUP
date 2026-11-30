# Roadmap Learning Plan

## Next Agent Prompt

The Roadmap Learning Plan feature is implemented locally and awaits user review. The user authorized a polished multi-source roadmap plan with one primary role and multiple skills and best-practice tracks. Preserve the unrelated benchmark edits in the worktree. Do not commit or push until the user asks.

- [x] Slice 01: canonical roadmap catalog, plan selection contract, and local persistence.
- [x] Slice 02: clear plan builder with single-role and multi-track selection.
- [x] Slice 03: saved plan overview, editing, and direct links back to existing roadmaps.

## Goal

Let a learner create one personal plan from one role roadmap, multiple skill roadmaps, and multiple best-practice roadmaps. Make the selection and resulting plan easy to understand, edit, and continue. Keep the existing roadmap pages as the authoritative learning experiences for each source.

## Product decisions

- A learner owns one saved “My Learning Plan” in the current browser profile.
- A plan contains zero or one primary role, zero or more skills, and zero or more best-practice tracks. A plan can be saved before a role is chosen.
- Track identity is the catalog ID, never its display title.
- Selecting a second role replaces the prior primary role with an explicit UI cue; tracks from different categories can be freely added and removed.
- The overview groups selected tracks by category and links to each existing roadmap page. It does not flatten several curricula into one graph or invent cross-track prerequisites.
- Existing roadmap detail routes and each roadmap’s existing progress store remain authoritative and unchanged. The plan overview may surface progress only where it can read the existing source progress reliably; it must not imply progress for unsupported custom pages.
- V1 persists selection in local storage, scoped to the signed-in user ID when available. This does not promise cross-device sync. No database migration or backend endpoint is needed.
- Existing roadmap card browsing, search, category filters, `?roadmap=` deep links, and standalone roadmap behavior continue to work.

## Design contract

- Preserve the roadmap section’s current editorial serif headings, restrained neutral palette, fine separators, compact rounded-full selection/status pills, and tabular-nums counters.
- The selection flow must state the role limit and the ability to select multiple tracks before the user selects anything.
- Keep the three categories visually distinct and aligned; expose selected counts and removal controls without turning every item into a nested card.
- Use a responsive review/selection layout with visible keyboard focus, meaningful labels, and unclipped controls at mobile widths.
- Avoid a dense all-at-once mega-graph. The saved plan is a scannable set of clearly attributed learning tracks.

## Ownership and seams

- `data/roadmapCatalog.ts` owns catalog IDs, titles, categories, and catalog-level badges. Existing explorer and new plan UI consume this owner.
- `services/learningPlanSelection.ts` owns the typed selection contract, category-aware add/remove/replace operations, validation, and user-scoped local persistence.
- `components/LearningPlanBuilder.tsx` owns plan selection and the saved-plan review surface; it composes catalog data and navigation callbacks but does not reimplement roadmap curricula or graph layout.
- `pages/catalog/roles/RoleRoadmapPage.tsx` owns the shared role-roadmap presentation. Role route modules bind the title and roadmap data; role data adapters normalize exceptional source shapes before rendering.
- `RoadmapExplorer.tsx` owns the existing browse/detail shell and opens the builder. `RoadmapCanvas.tsx` and `roadmapEngine.ts` remain the owners of generic roadmap graph and progress behavior.

## Slice graph

1. [01 — Catalog and plan contract](slices/01-catalog-and-plan-contract.md)
2. [02 — Plan builder presentation](slices/02-plan-builder-presentation.md) depends on 01.
3. [03 — Saved plan and continue flow](slices/03-saved-plan-and-continue.md) depends on 01 and 02.

## Risks and scope firewalls

- Roadmap catalog entries resolve to both custom visualizations and generic chapter-driven maps. Use the existing `getRoadmapPageById` / `getCatalogRoadmapChapters` paths only for navigation; never generate substitute roadmap content in the plan summary.
- Roadmap progress is currently browser-local and generally keyed by display-derived document keys. Do not merge node IDs or write a second progress system in this feature. A later slice can standardize cross-device progress if product needs it.
- Do not create a multi-role composite graph, automatic curriculum deduplication, time estimates, AI-generated sequencing, backend sync, sharing, or multiple named plans in this pass.
- Four benchmark files already have unrelated local edits. Keep them untouched and out of any staging operation.

## Verification and visual review

- Run `npm run typecheck --workspaces --if-present`, `npm run test --workspaces --if-present`, and `npm run build` after implementation.
- Manually inspect the builder and saved plan at desktop and mobile widths, including empty state, one role, many skills, many best-practice tracks, long names, role replacement, removal, refresh, and opening a source roadmap.
- Capture a candidate screenshot and ask an unprimed reviewer to critique it with `screenshot-critique` before accepting the presentation. Keep the candidate and review artifact under this spec folder.
- The first browser preview pass found that switching from the long selector into review retained the old scroll position. The review now scrolls to its heading, and selected tracks use divider rows instead of separate cards.
- Desktop and 390px mobile previews were inspected in the primary browser. The fresh visual-review agent could not inspect its separate preview because it rendered a blank dark page, so independent screenshot critique remains outstanding.
- If a baseline capture is available for the existing roadmap explorer, use `compare-screenshots` to check that the new entry point preserves the established spacing, typographic hierarchy, color, and density.

## Next Agent Prompt

No additional implementation slice is pending. Current V1 intentionally keeps progress inside each original roadmap; the overview does not combine or duplicate progress. Verify the catalog, persistence, review interactions, and responsive layout, then report the local uncommitted status.
