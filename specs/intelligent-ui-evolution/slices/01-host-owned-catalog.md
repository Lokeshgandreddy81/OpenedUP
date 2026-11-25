# Slice 01 — Host-owned generative UI catalog

## Contract unlocked

The current validated Sara presentation can be composed by a typed, developer-owned catalog and rendered inside the existing chat message. Existing comparison, Mermaid, chart, Gantt, lifecycle, pipeline, and composite messages continue to reopen through their current dispatcher.

## API seam and ownership

- Shared payload validation remains owned by `packages/contracts/src/schemas/intelligentUi.ts` and its resolver; the model cannot name an arbitrary component or action.
- The frontend catalog maps validated Sara blocks to existing native renderers. `json-render` owns safe tree traversal only; it does not own Sara payload validation, styling, evidence, or application actions.
- `AssistantResponse.tsx` remains the owner of prose/fence ordering. The dispatcher remains the single entry point for visual rendering.
- Any adapter must be a small projection from a validated payload into the catalog's tree. It must not introduce a parallel public payload format or bypass the shared resolver.

## Human-visible checkpoint

Use a local fixture with a heading, prose/callout, steps, and one existing diagram or chart. It must render in the Sara chat canvas using Sara's current typography and spacing. Include a neighboring prose paragraph and an invalid fixture to inspect error recovery. Do not call a live provider.

## Verification

- Unit tests: catalog accepts only registered block types and props; unsupported entries are rejected; validated existing composites map to a deterministic tree; invalid visuals do not erase nearby text.
- Integration test: feed the fixture through `AssistantResponse` and assert the registered native blocks appear in order.
- Run typecheck, targeted tests, build, and the existing Intelligent UI smoke suite. Report any Playwright infrastructure failure separately from a product failure.
- Inspect a local screenshot; run `screenshot-critique` as the last visual check. If comparing against the current composite presentation, run `compare-screenshots` on the matching crops.

## Delegated decisions

Implementer may choose internal helper names and the smallest renderer integration that keeps the current shared contract as the sole data validator. The catalog's public shapes, allowlist behavior, failure recovery, feature boundary, and no-live-call rule are fixed here.

## Must stay green

Existing comparison workspace tests, visual validation and repair tests, normal chat text rendering, typecheck, build, and the Intelligent UI smoke cases.

## Feedback that changes this slice

If the library duplicates existing validation or cannot preserve the Sara design without replacing the chat shell, stop the dependency integration and use the same catalog pattern with the existing renderer. Record the evidence and keep the reusable API seam; do not force a library into the product.
