# Chat intelligence workbench

## Next Agent Prompt

Status: Slice 01 implementation complete on `codex/chat-intelligence-workbench`. Rename and duplicate use the existing per-message calculator state. Focused unit tests (8/8), workspace typecheck, and the saved-scenario Playwright flow (1/1) pass. Desktop and 375px mobile captures are saved under `assets/`; fresh screenshot critique passed after fixing mobile result alignment and action affordance. Next: proceed to Slice 02. Last updated 2026-12-01.

### Checklist

- [x] [Slice 01 — Saved scenario actions](slices/01-saved-scenario-actions.md)
- [ ] [Slice 02 — Project health overview and risk ordering](slices/02-health-risk-overview.md)
- [ ] [Slice 03 — Decision history](slices/03-decision-history.md)
- [ ] [Slice 04 — Evidence and confidence](slices/04-evidence-confidence.md)
- [ ] [Slice 05 — Intelligence activity feed](slices/05-intelligence-activity-feed.md)

## Goal

Make saved what-if options and structured project analysis easier to review inside the chat that produced them. Complete the existing saved-scenario actions, make project health and risk ordering scannable, let users record decisions, connect recommendations with evidence and confidence, and present recent intelligence activity in one readable list.

## Context and decisions

- The user chose **chat-scoped data**, not project-level storage. Use the existing conversation transcript and per-message `interactiveUiState` only; do not add project-store fields, server APIs, account-level libraries, or cross-chat state.
- Preserve existing saved chats, structured payloads, and calculator state. Add optional fields and tolerant reads where state evolves; no data migration or hard cutover.
- Existing coverage is substantial: `project_health` already renders reported milestones, blockers, risks, and unknowns; calculator scenarios can be browsed, compared, restored, and deleted; comparison cells can reference source evidence; chat already has a live activity timeline. Extend these owners instead of creating parallel storage or a second activity stream.
- Keep all analysis grounded in the current chat or supplied attachments. Do not infer dates, likelihood, causal impact, confidence, or completed work from missing information. Mark unknowns explicitly.
- Risk ordering uses explicit qualitative likelihood, impact, and urgency labels supplied in the structured report. Provide user-selectable sorting by one field at a time; do not calculate an aggregate score.
- Decision history is an explicit, user-saved record in the decision guide block's existing chat-scoped state. It stores the chosen option, the user's reason, the assumptions they enter, and a timestamp. It does not modify the conversation transcript or project data.
- The evidence panel uses the existing comparison evidence references and confidence vocabulary. Show support at the recommendation and cell level, and identify missing or unsourced evidence without treating model confidence as fact.
- The intelligence feed is a bounded structured snapshot in a chat response, not a new background event service. It may contain recent analyses, changed assumptions, and recommendations that are present in the conversation context; unknown timestamps remain absent.

## Slice graph

1. **[Saved scenario actions](slices/01-saved-scenario-actions.md).** Add rename and duplicate actions to the existing per-calculator library. Keep the five-entry cap, generated results, and per-message storage key.
2. **[Health overview and risk ordering](slices/02-health-risk-overview.md).** Add an at-a-glance summary and qualitative risk dimensions to the existing `project_health` block. Keep the report read-only and based only on supplied context.
3. **[Decision history](slices/03-decision-history.md).** Let users save and reopen a decision record from the existing decision guide, scoped to that guide message.
4. **[Evidence and confidence](slices/04-evidence-confidence.md).** Make recommendation support, confidence labels, and evidence gaps readable in the existing comparison workspace.
5. **[Intelligence activity feed](slices/05-intelligence-activity-feed.md).** Add a bounded feed block for recent analyses, changed assumptions, and recommendations in the current chat.

## Verification and review

- Keep contract validation strict for new payload fields and preserve the existing prose fallback for invalid blocks.
- Add focused contract and consumer coverage through the actual answer-to-render path. Keep local state tests tied to the existing interactive state key.
- For each visual slice, capture desktop and 375px mobile output and run `screenshot-critique` on the final candidate. The first checkpoint is the scenario list with rename and duplicate actions; later slices use deterministic preview fixtures.
- Run workspace typecheck, full tests, build, and `npm run verify:intelligent-ui` before completion.
- The root README already links the existing planning, health, and project feature specs; add a link here so this workbench remains discoverable.

## Out of scope

Project-level records, cross-chat or cross-device scenario libraries, risk probability/aggregate scores, inferred schedules, autonomous experiment execution, automatic decision extraction, and background event collection.
