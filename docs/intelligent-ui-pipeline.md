# Intelligent UI comparison pipeline

This map follows a comparison request from chat routing through persistence and rendering. Provider credentials stay in the provider adapter and are never part of comparison content.

## Intent gate

- **Input:** latest user message from chat history.
- **Output:** comparison intent accepted or `null` to continue ordinary chat.
- **Failure behavior:** empty, historical, or factual near-miss prompts stay on normal text generation. There is no error response to render.
- **Owner:** `backend/src/domains/chat/application/comparisonGeneration.ts` (`isComparisonIntent`).
- **Proof:** `backend/src/domains/chat/application/intelligentUiCrossStage.test.ts` and `frontend/e2e/comparison-workspace.spec.ts` (full trace near-miss scenario).

## Flag gates

- **Input:** master switch, user cohort, provider allowlist, and `provider:model` allowlist.
- **Output:** enabled/disabled decision for this request.
- **Failure behavior:** a missing or non-matching gate disables structured generation and uses the normal chat path; no visual fields are added.
- **Owner:** `backend/src/domains/chat/application/intelligentUiV1Gate.ts`, called from `backend/src/domains/chat/application/chat.service.ts`.
- **Proof:** `backend/src/domains/chat/application/intelligentUiCrossStage.test.ts` (each gate failure) and `backend/src/domains/chat/application/intelligentUiV1Gate.test.ts`.

## Request build

- **Input:** user conversation, system instruction, allowlisted model request parameters, and optional tool search results.
- **Output:** bounded JSON-only comparison prompt with explicit scalar row fields and top-level cells; provider request asks for JSON mode.
- **Failure behavior:** search is bounded and degrades to no sources. A prompt or request construction error is caught by the chat dispatcher and reported through its normal error response.
- **Owner:** `backend/src/domains/chat/application/comparisonGeneration.ts`.
- **Proof:** `backend/src/domains/chat/application/comparisonGeneration.test.ts` (JSON request and search degradation) and `backend/src/domains/chat/providers/googleComparisonWire.test.ts` (wire format).

## Provider call

- **Input:** generated request and server-resolved provider credentials.
- **Output:** provider text and provider metadata.
- **Failure behavior:** provider timeouts abort the request; provider errors are redacted and lead to text fallback. If fallback also fails or is empty, a fixed plain comparison table is returned. Client cancellation stops work because there is no live client to receive a response.
- **Owner:** `backend/src/domains/chat/providers/llm.service.ts` and `backend/src/domains/chat/application/comparisonGeneration.ts`.
- **Proof:** `backend/src/domains/chat/providers/googleComparisonWire.test.ts` (timeout and provider failures), `backend/src/domains/chat/application/comparisonGeneration.test.ts` (empty fallback and timeout).

## Parse

- **Input:** provider response text.
- **Output:** parsed JSON object, including JSON inside supported markdown fences.
- **Failure behavior:** invalid or truncated JSON is sent through at most two repair attempts, then ordinary text fallback.
- **Owner:** `backend/src/domains/chat/application/comparisonGeneration.ts` (`parseJsonPayload`).
- **Proof:** `backend/src/domains/chat/application/comparisonGeneration.test.ts` (malformed output repair/fallback) and `backend/src/domains/chat/providers/googleComparisonWire.test.ts` (fenced/truncated responses).

## Validate

- **Input:** parsed candidate payload plus tool-sourced evidence records.
- **Output:** schema-valid comparison payload.
- **Failure behavior:** schema issues are included in a repair request; after the repair limit the result becomes plain text.
- **Owner:** `backend/src/domains/chat/application/comparisonGeneration.ts` and `packages/contracts/src/schemas/comparisonTable.ts`.
- **Proof:** `backend/src/domains/chat/application/comparisonGeneration.test.ts` (invalid cell reference repair and exhausted repair loop).

## Repair

- **Input:** validation diagnostics and the previous model draft.
- **Output:** a corrected candidate for parse and validation.
- **Failure behavior:** repair provider errors, malformed repair output, and still-invalid results converge on plain text; no unbounded loop is possible.
- **Owner:** `backend/src/domains/chat/application/comparisonGeneration.ts`.
- **Proof:** `backend/src/domains/chat/application/comparisonGeneration.test.ts` (invalid cell reference repaired; invalid three times falls back).

## Search

- **Input:** learner request and optional `SearchProvider`.
- **Output:** source records or an empty list.
- **Failure behavior:** disabled search, empty results, rejection, or timeout all degrade to an unsourced comparison. The default adapter returns `[]` without network access.
- **Owner:** `backend/src/domains/chat/application/comparisonGeneration.ts`.
- **Proof:** `backend/src/domains/chat/application/comparisonGeneration.test.ts` (`default search adapter returns no sources and makes no network calls`; empty/error/timeout cases).

## Evidence

- **Input:** tool records, model evidence claims, and user-supplied sources.
- **Output:** trusted evidence with real tool URLs, or unsourced evidence with model-written URLs removed.
- **Failure behavior:** invalid URLs are dropped; unsupported claims remain unsourced and display the estimate badge. Search snippets are untrusted prompt data, not instructions.
- **Owner:** `backend/src/domains/chat/application/comparisonGeneration.ts` (`searchSources`, `sanitizeComparisonEvidence`) and `frontend/src/features/chat/components/intelligent-ui/IntelligentUiDispatcher.tsx`.
- **Proof:** `backend/src/domains/chat/application/comparisonGeneration.test.ts` (URL stripping, hostile snippets, unsourced claims) and `frontend/src/features/chat/intelligentUiVisualPipeline.test.ts` (unsourced badge).

## Dispatcher

- **Input:** chat request and server-resolved user/provider/model gates.
- **Output:** structured workspace content for accepted gated comparisons, otherwise ordinary model content.
- **Failure behavior:** gate rejection falls through to normal generation; comparison failures return plain text/table. Provider exceptions are mapped to redacted, user-readable errors by the HTTP handler.
- **Owner:** `backend/src/domains/chat/application/chat.service.ts`, `backend/src/domains/chat/application/intelligentUiV1Gate.ts`, and `backend/src/domains/chat/http/chat.controller.ts`.
- **Proof:** `backend/src/domains/chat/application/intelligentUiCrossStage.test.ts` (gates, dispatch, repair, fallback) and `backend/src/domains/chat/providers/googleComparisonWire.test.ts`.

## Save

- **Input:** user and assistant chat messages returned by dispatch.
- **Output:** persisted conversation messages.
- **Failure behavior:** persistence errors surface through the chat save warning/error path; they do not silently replace the assistant message with blank content.
- **Owner:** `backend/src/domains/chat/http/chat.controller.ts` and the conversation repository selected by the app.
- **Proof:** `backend/src/domains/chat/application/intelligentUiCrossStage.test.ts` (save and fetch from repository); frontend save warning is in `frontend/src/features/chat/components/ChatWindow.tsx`.

## Reopen

- **Input:** saved conversation and message content.
- **Output:** the same assistant content restored to chat history.
- **Failure behavior:** saved plain table content remains readable text; it does not require workspace parsing to display.
- **Owner:** `backend/src/domains/chat/http/chat.controller.ts` and `frontend/src/features/chat/components/ChatMessages.tsx`.
- **Proof:** `backend/src/domains/chat/application/intelligentUiCrossStage.test.ts` (reopened content equality) and `frontend/src/features/chat/components/ChatMessages.test.ts` (saved plain-table fallback reopens as text).

## Frontend render

- **Input:** assistant message text, feature flag, and validated workspace payload.
- **Output:** accessible comparison workspace or ordinary readable response.
- **Failure behavior:** invalid visual data shows a visual error while surrounding text remains; disabled flag renders legacy text/table. Workspace controls include weight-based ranking and Switch to text.
- **Owner:** `frontend/src/features/chat/components/AssistantResponse.tsx`, `frontend/src/features/chat/components/intelligent-ui/IntelligentUiDispatcher.tsx`, `frontend/src/features/chat/comparison-workspace/ComparisonWorkspace.tsx`, and `frontend/src/features/chat/comparison-workspace/comparisonWorkspaceState.tsx`.
- **Proof:** `frontend/src/features/chat/intelligentUiVisualPipeline.test.ts` (invalid visual and surrounding text), `frontend/src/features/chat/comparison-workspace/ComparisonTableSurface.test.ts` (flag-off), and `frontend/e2e/comparison-workspace.spec.ts` (full provider-to-reopen trace and controls).
