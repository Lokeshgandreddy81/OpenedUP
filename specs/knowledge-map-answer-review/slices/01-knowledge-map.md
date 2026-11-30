# Slice 01: Knowledge map

## Contract

An assistant answer with source context offers “Build knowledge map”. The resulting compact graph contains a bounded set of named entities and source-grounded relationships across the selected document and attached references. Selecting an edge exposes the exact supplied source excerpt or opens its chapter page.

## API seam and owner

- Add `knowledge-map` to `ChapterChatRequestSchema.analysisMode`.
- Add optional `knowledgeMap` result data to the service result and persisted assistant message. Nodes have stable local IDs, a bounded label and kind; edges reference node IDs, have a bounded relationship label, and carry resolved citation IDs. Keep alias input internal to validation and never expose arbitrary model source IDs.
- Parse strict structured output, resolve aliases via `resolveChapterCitations`, discard malformed or unresolved items, bound nodes/edges/text, and include their citations in the ordinary result citation collection.
- `ChapterChatPanel` owns the explicit action and sends the original question with its current attachments/evidence through the established request lifecycle.
- `ChapterChatSources` owns graph and relationship rendering. Reuse the existing React Flow dependency if its compact graph can remain legible; source-linked relationship rows must remain usable without graph interaction.

## Human-visible artifact

Open the map from a grounded answer. It should show cross-document connections and let the user inspect the linked excerpt or PDF page. Empty/insufficient map results should say so instead of inventing a relationship.

## Verification

- Add focused service contract coverage for valid aliases, unknown aliases, bounds, and unsupported mode behavior.
- Preserve comparison-mode results and old persisted messages.
- Run required workspace typecheck, tests, and build after the full implementation.
- Capture desktop and narrow layouts and run the `screenshot-critique` skill as the final visual check. At narrow widths, stack the graph vertically so every node remains visible without shrinking dense maps below readable scale.

## Delegated decisions

Internal component extraction and reversible colors/spacing may be chosen during implementation. Do not widen document scope or relax source resolution.
