# Sara Intelligent UI evolution

## Next Agent Prompt

Status: slices 01 and 02 are implemented on `codex/intelligent-ui-generative-ui`, based on production `origin/main` at `9147b83` (2026-11-26). The current production checkout contains comparison workspace plus Sara-native renderers for diagrams, charts, step sequences, and composed presentations. The user wants Intelligent UI to become an adaptive, ChatGPT-like response experience, not just a comparison table.

Next, implement **slice 03: safe user interactions**. Preserve Sara's chat shell, existing persisted `sara-ui:*` fences, backend provider routing, readable text fallback, and visual style. Keep every action developer-owned and bounded. Do not make live provider calls.

Slice 01 projects the already validated composite contract into a two-component `json-render` catalog (`Presentation` and `PresentationBlock`) and renders it through the existing native block components. The catalog reuses `CompositePresentationBlockSchema`; the renderer has a Sara-native fallback if projection validation fails. `AssistantResponse` fixture tests cover all six block types, preserve adjacent prose, and assert existing Sara style tokens. Slice 02 adds a separate exact `provider:model` allowlist restricted to chat-capable catalog models and adaptive system guidance; additional guidance is off by default and voice prompts are excluded. Both streaming and non-streaming paths have mocked-provider coverage. The route reuses `finalizePresentationResponse` and does not alter the comparison gate. Final local verification: root typecheck/build pass; contracts 70/70; backend 391 pass, 1 skipped, 0 failed; frontend 205/205; Intelligent UI verification 82/82, safety test 1/1, and Playwright 10/10. No browser screenshot acceptance has been performed for the adaptive composite renderer.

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
2. **02 — Adaptive format selection.** Add a backend-owned, default-off route that lets an allowlisted model choose between plain prose and the existing approved presentation payloads for suitable requests. Comparison remains its own generator. Reuse the existing visual repair/fallback owner; add fake-provider cases for useful visual, plain answer, malformed then repaired, always-invalid, timeout, and unsupported provider.
3. **03 — Safe user interactions.** Add one bounded interaction type at a time (initial candidate: editable plan steps or a choice control). A closed action enum and application-owned handlers own behavior; test keyboard use, accessibility, invalid action rejection, undo/retry, and chat-history reopen.
4. **04 — Evidence and broader formats.** Add source-backed evidence and other formats only where data or tool results support them. Measure provider selection/fallback quality before enabling additional models or formats.

## Review map

- Contract and catalog ownership: `packages/contracts`.
- Backend answer choice and repair: `backend/src/domains/chat/application`.
- Safe rendering and visual design: `frontend/src/features/chat/components/intelligent-ui`.
- Chat boundary and readable text sequencing: `frontend/src/features/chat/components/AssistantResponse.tsx`.
- Playable validation: local preview fixtures and the existing Intelligent UI Playwright config.

The existing `specs/intelligent-visuals/` records the first learning-presentation implementation. This plan owns the next product phase and supersedes that plan only for adaptive routing and catalog integration; its shipped contracts and rendering guarantees remain in force.

## Verification gates

- Shared schema tests reject unknown components/actions, malformed trees, oversized payloads, and invalid evidence; compatibility fixtures still resolve all existing `sara-ui:*` blocks.
- Backend tests prove the default-off gate, eligible route, plain-text path, bounded repair, timeout, and no loss of authored prose.
- Frontend tests exercise the actual response-to-renderer path and each registered component; malformed content produces an inline visual error while adjacent text remains visible.
- Run typecheck, full unit suite, build, and Intelligent UI Playwright checks for the candidate. For any changed visual, run the unprimed `screenshot-critique` as the last visual acceptance check; use `compare-screenshots` when a before/after shot is available.
- Do not treat a local deterministic fixture as proof that live provider output is reliable. Live checks require a separately authorized production test.

## Deferred

Do not migrate stored chat history, replace all renderers, adopt AG-UI transport, enable arbitrary model-generated component trees, add tool execution from model output, or widen production rollout in this pass.
