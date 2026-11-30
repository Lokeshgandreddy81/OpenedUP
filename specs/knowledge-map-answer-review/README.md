# Knowledge map and answer review

## Next Agent Prompt

You are maintaining the source-grounded document chat features requested on 2026-11-30. Both features are implemented on branch `codex/knowledge-map-answer-review`; typecheck, tests, and build have passed. Final refinement aligns answer supplements with Sara's `#0047ff` active emphasis, readable labels, compact unboxed details, serif headings, pill actions, and clean dividers. The knowledge map reflows vertically at narrow widths so its nodes stay visible without shrinking dense desktop maps. Keep each analysis opt-in from an answer and limited to the chapter and files supplied for that answer. Update this handoff section before ending your pass.

- [x] Implement the knowledge map contract, action, rendering, and source inspection in [slice 01](slices/01-knowledge-map.md).
- [x] Implement the answer review contract, action, rendering, and source inspection in [slice 02](slices/02-answer-review.md).
- [x] Run repository quality gates and review the UI captures after both slices.

## Goal

Add two user-invoked analyses to the existing chapter/document chat. A knowledge map presents important concepts and source-supported relationships across the selected document passages and any files attached to the answer. An answer review summarizes what the answer covered, links support to supplied evidence, and identifies what the evidence does not establish.

## Decisions and boundaries

- Both features are opened by an explicit action on an assistant answer; they do not run after every answer.
- Knowledge map scope is the current answer's selected document evidence and attachments only. It does not crawl other chats, the full library, or unrelated files.
- Every relationship and review support item resolves only through host-supplied aliases (`P`, `V`, `A`, `I`) and the existing bounded citation resolver. No model-authored URLs, page numbers, or source identifiers are trusted.
- Existing chats and comparison findings continue to work. New structured fields are optional; old messages need no migration.
- Source inspection reuses the citation excerpt panel and PDF page opener already owned by `ChapterChatSources`.
- Keep provider/model selection, question history, attachment handling, and current answer generation behavior intact.

## Ownership invariants

- `ChapterChatRequestSchema` owns allowed analysis modes.
- `chapterChat.service.ts` owns structured model output validation and alias-to-citation resolution.
- `ChapterChatMessage` owns persisted analysis results; thread restoration continues to accept legacy messages.
- `ChapterChatPanel` owns user actions and reuses its existing request lifecycle.
- `ChapterChatSources` owns rendering analyses and jumping to the cited excerpt/page.
- Use the repository's existing React Flow dependency for the knowledge-map graph if it supports a readable compact graph; relationship rows remain the accessible source-inspection surface.

## Review map

The visual review surface is the answer supplements below an assistant response. Capture the knowledge map with several nodes and cross-file edges, and the answer review with both supported points and missing information. Run `screenshot-critique` as the last visual check. There is no reference screenshot, so no candidate-vs-target comparison is needed.

## Deferred

- Whole-library indexing, persistent cross-chat entity resolution, and automatic map generation.
- Evaluating the factual truth of the original answer beyond comparing it with sources supplied to this request.
- Exporting maps or reviews.
