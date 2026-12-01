# Chat intelligence workbench

## Next Agent Prompt

Status: Slices 01–06 are implemented on `codex/chat-intelligence-workbench`. The work extends chat-scoped scenario state, project health, decision guides, comparison evidence, structured activity summaries, and explicit task dependencies. The status treatment uses Sara's neutral surface and text colors; health, evidence, and assumption criteria have no colored status pills. Desktop and 375px mobile captures are saved under `assets/`. Last updated 2026-12-01.

### Checklist

- [x] [Slice 01 — Saved scenario actions](slices/01-saved-scenario-actions.md)
- [x] [Slice 02 — Project health overview and risk ordering](slices/02-health-risk-overview.md)
- [x] [Slice 03 — Decision history](slices/03-decision-history.md)
- [x] [Slice 04 — Evidence and confidence](slices/04-evidence-confidence.md)
- [x] [Slice 05 — Intelligence activity feed](slices/05-intelligence-activity-feed.md)
- [x] [Slice 06 — Dependency explorer](slices/06-dependency-explorer.md)

## Goal

Make saved what-if options and structured project analysis easier to review inside the chat that produced them. Complete the existing saved-scenario actions, make project health and risk ordering scannable, let users record decisions, connect recommendations with evidence and confidence, present recent intelligence activity in one readable list, and expose explicitly stated task dependencies.

## Context and decisions

- The user chose **chat-scoped data**, not project-level storage. Use the existing conversation transcript and per-message `interactiveUiState` only; do not add project-store fields, server APIs, account-level libraries, or cross-chat state.
- Preserve existing saved chats, structured payloads, and calculator state. Add optional fields and tolerant reads where state evolves; no data migration or hard cutover.
- Existing coverage is substantial: `project_health` already renders reported milestones, blockers, risks, and unknowns; calculator scenarios can be browsed, compared, restored, and deleted; comparison cells can reference source evidence; chat already has a live activity timeline. Extend these owners instead of creating parallel storage or a second activity stream.
- Keep all analysis grounded in the current chat or supplied attachments. Do not infer dates, likelihood, causal impact, confidence, or completed work from missing information. Mark unknowns explicitly.
- Keep status and evidence labels on Sara's neutral surface and text colors; do not add green or amber fills, borders, or status pills.
- Risk ordering uses explicit qualitative likelihood, impact, and urgency labels supplied in the structured report. Provide user-selectable sorting by one field at a time; do not calculate an aggregate score.
- Decision history is an explicit, user-saved record in the decision guide block's existing chat-scoped state. It stores the chosen option, the decision maker, the user's reason, the assumptions they enter, and a timestamp. Existing records without a maker remain readable and display “Not recorded.” It does not modify the conversation transcript or project data.
- The evidence panel uses the existing comparison evidence references and confidence vocabulary. Show support at the recommendation and cell level, and identify missing or unsourced evidence without treating model confidence as fact.
- The intelligence feed is a bounded structured snapshot in a chat response, not a new background event service. It may contain recent analyses, changed assumptions, and recommendations that are present in the conversation context; unknown timestamps remain absent.
- The dependency explorer shows only explicit decision, task, and milestone prerequisite links from the current chat or attachments. It does not infer relationships, status, dates, or schedule effects.

## Slice graph

1. **[Saved scenario actions](slices/01-saved-scenario-actions.md).** Add rename and duplicate actions to the existing per-calculator library. Keep the five-entry cap, generated results, and per-message storage key.
2. **[Health overview and risk ordering](slices/02-health-risk-overview.md).** Add an at-a-glance summary and qualitative risk dimensions to the existing `project_health` block. Keep the report read-only and based only on supplied context.
3. **[Decision history](slices/03-decision-history.md).** Let users save and reopen a decision record from the existing decision guide, scoped to that guide message.
4. **[Evidence and confidence](slices/04-evidence-confidence.md).** Make recommendation support, confidence labels, and evidence gaps readable in the existing comparison workspace.
5. **[Intelligence activity feed](slices/05-intelligence-activity-feed.md).** Add a bounded feed block for recent analyses, changed assumptions, and recommendations in the current chat.
6. **[Dependency explorer](slices/06-dependency-explorer.md).** Render explicitly supplied prerequisite links among decisions, tasks, and milestones without deriving schedule effects.

## Verification and review

- Keep contract validation strict for new payload fields and preserve the existing prose fallback for invalid blocks.
- Add focused contract and consumer coverage through the actual answer-to-render path. Keep local state tests tied to the existing interactive state key.
- For each visual slice, capture desktop and 375px mobile output and run `screenshot-critique` on the final candidate. The first checkpoint is the scenario list with rename and duplicate actions; later slices use deterministic preview fixtures.
- Run workspace typecheck, full tests, build, and `npm run verify:intelligent-ui` before completion.
- The root README already links the existing planning, health, and project feature specs; add a link here so this workbench remains discoverable.

## Out of scope

Project-level records, cross-chat or cross-device scenario libraries, risk probability/aggregate scores, inferred schedules, autonomous experiment execution, automatic decision extraction, and background event collection.

## Known issues

- `npm run verify:intelligent-ui` still has two existing comparison smoke failures: dragging the Price weight slider leaves it at `5` rather than `0`, and one composite presentation node exceeds its card bounds on mobile. The focused evidence-map and dependency-explorer browser flows pass; these failures are outside the two current slices.
- On narrow screens, the shared assistant response column constrains the decision log and dependency explorer, so longer text wraps more heavily. The comparison workspace also hides Quality and Weighted score columns on mobile; its evidence map identifies missing support, but the hidden-column presentation needs a separate chat-layout/table pass.
