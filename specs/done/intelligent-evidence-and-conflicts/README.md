# Verified evidence in chapter chat

## Purpose

Chapter chat lets readers inspect source passages behind grounded answers and compare a selected document with files attached to that request. The feature exists so readers can check what Sara used and review source-linked findings that report agreements, differences, or unanswered questions.

## Why this shape

Chapter chat already maps citation labels to page and attachment records supplied with a request. Comparison findings resolve those same labels to source IDs, so both features stay tied to the request's source set. A short excerpt snapshot keeps cited text inspectable after a chat is reopened without storing full attachment contents.

The comparison flow is explicit and request-scoped: the user starts it from a chapter-chat answer, and the backend receives the selected-document passages and attached references from that request. General chat and library-wide search are outside this feature's contract.

## Invariants

- Only source aliases created from the current host-supplied request can become structured citations or findings. Source IDs and page navigation are host-resolved; freeform answer text remains model-authored.
- Persisted excerpts are bounded snapshots of cited text. Full attached-file contents are removed when chat messages are saved. Image citations keep their source identity and page location where available, but do not claim to contain extracted text.
- Agreement and disagreement findings need evidence from both the selected document and an attached source. Open questions may cite the relevant source or sources without asserting a verified conflict.
- Saved messages from before excerpt snapshots remain readable and keep their existing page/source citation behavior.
- Finding entries that fail source validation are dropped independently. A non-greeting answer is returned when its answer or accepted finding citations resolve; invalid findings do not replace it.
- If the originating thread still exists, a response is written to the thread where its request started, even if the user changes the selected thread before generation finishes.

## Code map

- `backend/src/domains/chat/application/chapterChat.service.ts` owns citation alias resolution and comparison finding validation.
- `packages/contracts/src/schemas/index.ts` owns the strict chapter-chat request shape.
- `frontend/src/features/chapters/components/ChapterChatPanel.tsx` owns the explicit comparison action and request lifecycle.
- `frontend/src/features/chapters/components/ChapterChatSources.tsx` owns citation, excerpt, and finding presentation.
- `frontend/src/features/chapters/services/chapterChatThreads.ts` owns saved chapter-chat message data and attachment-content removal.
- `backend/src/domains/chat/application/chapterChat.service.test.ts`, `packages/contracts/src/schemas/contracts.test.ts`, and `frontend/src/features/chapters/services/chapterChatThreads.test.ts` cover source resolution, the comparison request shape, and persistence behavior.

## Decisions and limits

This feature is scoped to chapter/document chat, where source citations and page navigation are already part of the request flow. General-chat claim attribution, corpus-wide comparison, and external search are not part of its current contract.
