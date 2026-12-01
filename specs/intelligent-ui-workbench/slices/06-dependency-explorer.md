# Slice 06 — Dependency explorer

## Goal

Show which explicitly supplied tasks and milestones depend on other decisions or work items.

## Contract and owner

- `PresentationDependencyExplorerBlock` owns a bounded set of typed decision, task, and milestone nodes and directed prerequisite links.
- Every link references two declared nodes, and the graph cannot contain duplicate links, self-dependencies, or cycles.
- `DependencyExplorerBlockView` groups declared prerequisite links by dependent item. It does not calculate dates, schedule impact, status, or unreported relationships.
- The block is a chat response visualization and does not create project-level state.

## Human-visible checkpoint

The dependency explorer preview shows a decision, milestone, and task chain, with the required prerequisite visible for each dependent item at desktop and 375px mobile widths.

## Verification

- Validate graph bounds, unique IDs and links, valid references, self-link rejection, and cycle rejection.
- Verify the renderer preserves surrounding prose and reports explicit prerequisite relationships without adding timeline claims.
- Check desktop and 375px mobile screenshots.

## Firewalls

No inferred dependency, schedule estimate, project persistence, editing, or mutation of tasks and decisions.
