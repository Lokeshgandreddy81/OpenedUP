# Slice 08 — OpenUI Lang in Sara's catalog

## Goal

Use OpenUI Lang's compact component-call syntax with a small Sara-owned library, then render the result through Sara's existing composite contract and native components.

## Accepted subset

- Accept a single `openui` fence containing one-line assignments, a `Presentation(title, subtitle, [childIds])` root, and one to twelve `Text(title, body)` or `Callout(tone, title, body)` children.
- Accept only JSON double-quoted string literals, optional `null` titles/subtitles, and a flat comma-separated list of declared child references.
- Require unique statement names, unique root references, all children reachable exactly once, and final `CompositePresentationPayloadSchema` validation.
- Reject expressions, operators, objects, state, queries, mutations, actions, functions, tool bindings, multiline statements, unknown components, and extra/orphan statements.
- Use Sara's existing artifact format and renderer; keep defaults/allowlists as currently configured.

## Verification

- `packages/contracts/src/utils/openUiSaraSurface.test.ts` checks valid adaptation, escaped strings, invalid references, orphan/duplicate declarations, unsupported expressions/actions/queries/state/components, multiline calls, and schema-invalid values.
- `frontend/src/features/chat/intelligentUiVisualPipeline.test.ts` checks native rendering with surrounding prose, visible errors for unsupported expressions, and artifact format recognition.
- `backend/src/domains/chat/application/intelligentUiCrossStage.test.ts` proves the instructions are gated and an allowlisted OpenUI response reaches the chat output path.
- No OpenUI dependency is added. This adapter is not a conforming general OpenUI Lang 1.1 parser or renderer.

## Reference

- [OpenUI Lang 1.1 language specification](https://github.com/thesysdev/openui/blob/main/spec/language.md) defines the line-oriented statements, expressions, and component-call syntax.
- [OpenUI overview](https://github.com/thesysdev/openui/blob/main/spec/overview.md) describes how a library defines the model-visible components and root.
- [OpenUI source repository](https://github.com/thesysdev/openui) contains the language, runtime, and framework packages.

## Deferred

General parsing/conformance, streaming partials, edit merges, expressions, state, actions, queries, mutations, and OpenUI's renderer/runtime are outside this slice. Keep using the Sara catalog and shared validator as the authority.
