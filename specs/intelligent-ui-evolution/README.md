# Sara Intelligent UI evolution

## Next Agent Prompt

Status: slices 01–14 are implemented on `codex/intelligent-ui-generative-ui`, based on production `origin/main` at `9147b83` (2026-11-26). Slice 05 adds a bounded A2UI v0.9.1 static-surface adapter to Sara's existing contract and renderer. Slice 06 adds a bounded AG-UI 1.0 lifecycle/text stream reader at Sara's existing SSE consumer. Slice 07 adds a text-only bridge to assistant-ui's ExternalStoreRuntime message shape without taking over Sara's state or renderer. Slice 08 adds a strict OpenUI Lang 1.1 literal-only Sara catalog that resolves to the shared composite contract. Slice 09 adds a Ripple-inspired local calculator with bounded arithmetic and Sara-owned state and rendering. Slice 10 turns complete numeric comparison scores into an optional Sara-native chart. Slice 11 adapts shadcn/ui AI Elements' Questionnaire pattern as a bounded Sara composite block whose explicitly submitted choice continues through Sara's existing chat path. Slice 12 makes structured diagrams navigable through an existing React Flow dependency while leaving Mermaid's path intact. Slice 13 accepts a narrow Vercel AI SDK UI Message Stream subset at Sara's existing stream boundary and maps only validated custom presentation data into Sara's catalog. Slice 14 adapts Streamdown's incomplete-inline-Markdown rendering idea to Sara's existing Markdown renderer. The product includes the comparison workspace, adaptive Sara-native presentations, bounded task-plan checkboxes, source-linked comparison evidence, static A2UI composition, AG-UI and AI SDK UI stream interoperability, assistant-ui message interoperability, static OpenUI composition, a local interactive calculator, grounded comparison charts, a one-step clarification questionnaire, explorable structured diagrams, and readable partial Markdown during streaming. Mobile screenshots and fresh visual critiques are recorded under `assets/`.

Next, keep all work uncommitted until the user asks. Run the offline prompt-quality evaluation when provider credentials are available, and add a production SearchProvider only after its source and key handling are selected. Current defaults stay off and no live provider/search calls were made. Preserve the readable text fallback and Sara visual language.

Typecheck, build, the full suite, and the Intelligent UI verification pass on the current code. Search uses an internal provider injection seam, with no production adapter configured; the default remains no-network and unsourced. A2UI is a strict static interchange subset, not full runtime/protocol support; dynamic data binding, streaming updates, and agent actions are deferred. AG-UI support is a single-run lifecycle and assistant-text subset at the stream consumer; state, tools, reasoning, subagents, multi-run replay, and transport adoption are deferred. AI SDK UI support is limited to text chunks and validated `data-sara-presentation` payloads; reasoning, source, tool, and unknown data parts are ignored, while reset-step replaces only the current rendered draft. Streamdown's inline completion idea is applied only to one unfinished bold, italic, strikethrough, or inline-code marker in the streaming display; it does not mutate stored answer text or replace Sara's Markdown, code, math, Mermaid, link, or table renderers. assistant-ui support is a text-only ExternalStoreRuntime message projection; its runtime, components, attachments, and tool parts are not adopted. OpenUI support is a single-line literal subset with Sara's `Presentation`, `Text`, and `Callout` catalog; expressions, streaming edits, actions, state, and tool queries are not supported. Ripple support is limited to one host-registered calculator, with bounded arithmetic evaluated locally; its general runtime, generated actions, and other widgets are not adopted. Open Intelligent UI's comparison-to-chart follow-up is implemented locally from complete numeric score data; its router, CopilotKit app, sandboxed custom code, maps, and network calls are not adopted. shadcn/ui AI Elements' Questionnaire pattern is rendered with Sara-native controls and chat callbacks; no component package, alternate runtime, freeform answers, conditional branches, or persistence is adopted. No live provider call or production rollout has been performed.

Visual review: [composite card](assets/composite-card-mobile.png), [composite chat](assets/composite-chat-mobile.png), [task plan](assets/task-plan-mobile.png), [explorable diagram](assets/reactflow-diagram-mobile.png), and [streaming Markdown](assets/streamdown-mobile.png). Unspecified implementation decisions are tracked in [choices.md](choices.md).

## Goal

Let Sara choose a useful response presentation from a host-owned vocabulary: plain chat, a composed explanation, a plan, a chart from real data, a diagram, or an existing specialized workspace. The model supplies content and a composition; Sara owns available components, styling, validation, and interactions. Text remains the reliable answer when a visual is unnecessary or invalid.

This is a product evolution of the existing visual system, not a replacement chat client. The first implementation should compose existing Sara-native blocks through one approved catalog and preserve existing answers when chats reopen.

## Decisions and boundaries

- Keep Sara's current chat shell, streaming path, response persistence, and existing `sara-ui:*` formats.
- Use Vercel `json-render` as a real, pinned catalog/rendering dependency only where it can reuse the current shared Zod contract; do not adopt a second component roster or a second validation owner.
- Keep every model-selectable component and action developer-owned. No model-supplied React names, executable HTML/JS/SVG, arbitrary URLs, or unbounded callbacks.
- Reuse the current composite blocks and specialized renderers. Do not duplicate diagrams, charts, or comparison logic in the new renderer.
- Preserve surrounding prose on every parse, validation, repair, timeout, or render error. Never turn an invalid presentation into an empty assistant message.
- Keep the feature disabled by default until routing and rendering pass the local contract and browser gates. No production environment edits or provider calls in this work.
- Treat assistant-ui, A2UI, and AG-UI as architecture references for component catalogs and agent/client boundaries; do not replace Sara's chat runtime with those stacks.

## Slice graph

1. **[01 — Host-owned generative UI catalog](slices/01-host-owned-catalog.md).** Integrate `json-render` at the composition/render seam using a Sara-owned catalog derived from the current shared contract. Preserve existing payload compatibility, typography, surrounding prose, and deterministic error recovery. Produce a local preview/fixture and prove rendering through `AssistantResponse`.
2. **[02 — Adaptive format selection](slices/02-adaptive-format-selection.md).** A default-off exact model allowlist enables Sara's existing validated presentation formats for suitable text-chat requests; comparison remains separate.
3. **[03 — Safe user interactions](slices/03-safe-user-interactions.md).** A strict plan block supports Sara-owned local checkboxes without model-selected actions. Completion state resets on reopen.
4. **[04 — Evidence and format selection](slices/04-evidence-and-format-selection.md).** Production table evidence is sanitized against supplied conversation content; the legacy comparison-search helper is limited to evaluation and tests. Adaptive output uses validated Sara renderers and grounded data.
5. **[05 — A2UI surfaces in Sara's catalog](slices/05-a2ui-sara-surfaces.md).** Accept a static A2UI v0.9.1 surface only through Sara's exact component catalog and shared composite validator; render through the existing Sara components.
6. **[06 — AG-UI stream interoperability](slices/06-ag-ui-stream-interoperability.md).** Accept AG-UI 1.0 run lifecycle and assistant text events at the existing chat stream boundary while preserving Sara's legacy SSE protocol and response rendering.
7. **[07 — assistant-ui message interoperability](slices/07-assistant-ui-message-interoperability.md).** Project Sara text messages to and from assistant-ui's ExternalStoreRuntime shape while retaining Sara's message store and native renderer.
8. **[08 — OpenUI Lang in Sara's catalog](slices/08-openui-lang-sara-catalog.md).** Accept a strict OpenUI Lang 1.1 static subset with a Sara-owned component library and map it through the shared composite schema.
9. **[09 — Ripple-style local calculator](slices/09-ripple-local-calculator.md).** Use a bounded Ripple-style JSON spec for a local calculator; Sara owns state, arithmetic evaluation, validation, and rendering.
10. **[10 — Open Intelligent UI comparison charts](slices/10-openintelligentui-comparison-charts.md).** Turn complete comparison scores into a chart using Sara's existing validated chart renderer; incomplete scores are omitted.
11. **[11 — AI Elements clarification questionnaire](slices/11-ai-elements-clarification-questionnaire.md).** Let a learner answer a bounded clarification inside an adaptive presentation, then continue through Sara's existing chat callback.
12. **[12 — React Flow explorable diagrams](slices/12-react-flow-explorable-diagrams.md).** Make structured diagrams navigable while keeping their content, layout rules, visual style, and accessibility behavior owned by Sara.
13. **[13 — AI SDK UI stream interoperability](slices/13-ai-sdk-ui-stream-interoperability.md).** Accept a bounded text and validated Sara presentation subset at the existing SSE boundary without adopting a second chat runtime.
14. **[14 — Streamdown-style streaming Markdown](slices/14-streamdown-inline-completion.md).** Keep supported incomplete inline formatting readable as tokens arrive without changing persisted Markdown or replacing Sara's renderer.

## Review map

- Contract and catalog ownership: `packages/contracts`.
- Backend answer choice and repair: `backend/src/domains/chat/application`.
- Safe rendering and visual design: `frontend/src/features/chat/components/intelligent-ui`.
- Chat boundary and readable text sequencing: `frontend/src/features/chat/components/AssistantResponse.tsx`.
- Playable validation: local preview fixtures and the existing Intelligent UI Playwright config.

The existing `specs/intelligent-visuals/` records the first learning-presentation implementation. This plan owns the next product phase and supersedes that plan only for adaptive routing and catalog integration; its shipped contracts and rendering guarantees remain in force.

Source inspection and cross-document comparison are covered by the [verified chapter-chat evidence rationale](../done/intelligent-evidence-and-conflicts/README.md).

## Verification gates

- Shared schema tests reject unknown components/actions, malformed trees, oversized payloads, and invalid evidence; compatibility fixtures still resolve all existing `sara-ui:*` blocks.
- Backend tests prove the default-off gate, eligible route, plain-text path, bounded repair, timeout, and no loss of authored prose.
- Frontend tests exercise the actual response-to-renderer path and each registered component; malformed content produces an inline visual error while adjacent text remains visible.
- Run typecheck, full unit suite, build, and Intelligent UI Playwright checks for the candidate. For any changed visual, run the unprimed `screenshot-critique` as the last visual acceptance check; use `compare-screenshots` when a before/after shot is available.
- Do not treat a local deterministic fixture as proof that live provider output is reliable. Live checks require a separately authorized production test.

## Deferred

Do not migrate stored chat history, replace all renderers, adopt AG-UI transport, enable arbitrary model-generated component trees, add tool execution from model output, or widen production rollout in this pass.
