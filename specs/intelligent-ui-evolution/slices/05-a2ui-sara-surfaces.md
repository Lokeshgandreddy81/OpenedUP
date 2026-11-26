# Slice 05 — A2UI surfaces in Sara's catalog

## Goal

Let an allowlisted model describe a compact, composed explanation using the A2UI v0.9.1 JSONL surface protocol, while Sara continues to own validation, components, rendering, and presentation style.

## Protocol and ownership

- Support one static surface: exactly `createSurface` then `updateComponents`, with the exact Sara catalog ID `tosara.in:intelligent-ui:v0.9.1`.
- Sara's shared contracts validate the resulting canonical composite payload. The host renders it through the existing Sara composite renderer and component catalog.
- The component graph is one `Presentation` root and up to twelve direct content children. Sara's catalog permits `Text`, `Callout`, `Steps`, `TaskPlan`, `Comparison`, `Diagram`, and `Chart` only.
- Reject other protocol messages, data models, bindings, actions, functions, remote catalogs, themes, component properties, duplicate/orphan IDs, and invalid contract content.
- Preserve all surrounding assistant prose. Invalid A2UI content uses the normal inline visual error, leaving readable text intact.
- Do not add an A2UI runtime dependency in this slice. The A2UI protocol remains an interchange format; Sara remains the design system and validation owner.

## Human-visible checkpoint

Render a valid A2UI JSONL fixture inside the normal chat response with an intro and closing paragraph. It must use Sara's serif title, neutral surfaces, established spacing, and existing native blocks. A malformed or unsupported component fixture must show an inline error and retain both paragraphs.

## Verification

- Contract tests cover the official v0.9.1 envelope subset, catalog lock, component graph, existing composite schema validation, and rejection of actions/data bindings/unknown components.
- `AssistantResponse` tests prove the A2UI fence uses native Sara components and retains adjacent prose.
- Backend dispatcher test proves the A2UI instructions are gated off by default and an allowlisted response passes the existing final validation pipeline.
- Typecheck, contract tests, targeted frontend tests, `npm run verify:intelligent-ui`, and the full test suite.
- Do not enable any adaptive or search default, make live provider calls, commit, or push in this slice.
- Visual check: the 375px A2UI capture is `frontend/test-results/intelligent-ui-a2ui-mobile.png`; an unprimed visual review found no concrete clipping, overlap, contrast, or spacing defects.

## Official reference

- [A2UI v0.9.1 protocol](https://github.com/a2ui-project/a2ui/blob/main/specification/v0_9_1/docs/a2ui_protocol.md) defines JSONL surface messages, component catalogs, and adjacency-list child references.
- [A2UI project README](https://github.com/a2ui-project/a2ui) describes the host-owned catalog and native renderer architecture.

## Deferred

Progressive component updates, data-model binding, renderer-to-agent actions, transport integration, and the official A2UI renderer/runtime are deferred. They require separate product and security review; the current chat stream and persisted content remain unchanged.
