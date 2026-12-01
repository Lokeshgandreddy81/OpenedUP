# Chat intelligence workbench

## Next Agent Prompt

Status: Slices 01–13 are implemented; the chat-scoped Intelligence UI workbench is complete on `codex/chat-intelligence-workbench`. The work extends chat-scoped scenario state, project health, decision guides, comparison evidence, structured activity summaries, and explicit task dependencies. The status treatment uses Sara's neutral surface and text colors; health, evidence, and assumption criteria have no colored status pills. Desktop and 375px mobile captures are saved under `assets/`. Last updated 2026-12-01.

### Checklist

- [x] [Slice 01 — Saved scenario actions](slices/01-saved-scenario-actions.md)
- [x] [Slice 02 — Project health overview and risk ordering](slices/02-health-risk-overview.md)
- [x] [Slice 03 — Decision history](slices/03-decision-history.md)
- [x] [Slice 04 — Evidence and confidence](slices/04-evidence-confidence.md)
- [x] [Slice 05 — Intelligence activity feed](slices/05-intelligence-activity-feed.md)
- [x] [Slice 06 — Dependency explorer](slices/06-dependency-explorer.md)
- [x] [Slice 07 — Risk scenario simulator](slices/07-risk-scenario-simulator.md)
- [x] [Slice 08 — Recommendation trade-offs](slices/08-recommendation-tradeoffs.md)
- [x] [Slice 09 — Constraint tracker](slices/09-constraint-tracker.md)
- [x] [Slice 10 — What changed](slices/10-what-changed.md)
- [x] [Slice 11 — Stakeholder impact map](slices/11-stakeholder-impact-map.md)
- [x] [Slice 12 — Plan consistency check](slices/12-plan-consistency-check.md)
- [x] [Slice 13 — Decision-ready brief](slices/13-decision-ready-brief.md)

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
- Risk scenarios use conditional cost and calendar-day deltas supplied in the response; qualitative likelihood never becomes a probability. Constraints are compared only when compatible declared values are present.
- Change summaries show explicit before/after facts from the current chat. Stakeholder impact, consistency checks, and decision briefs cite only supplied names, facts, evidence, and open questions; unknowns stay visible.

## Slice graph

1. **[Saved scenario actions](slices/01-saved-scenario-actions.md).** Add rename and duplicate actions to the existing per-calculator library. Keep the five-entry cap, generated results, and per-message storage key.
2. **[Health overview and risk ordering](slices/02-health-risk-overview.md).** Add an at-a-glance summary and qualitative risk dimensions to the existing `project_health` block. Keep the report read-only and based only on supplied context.
3. **[Decision history](slices/03-decision-history.md).** Let users save and reopen a decision record from the existing decision guide, scoped to that guide message.
4. **[Evidence and confidence](slices/04-evidence-confidence.md).** Make recommendation support, confidence labels, and evidence gaps readable in the existing comparison workspace.
5. **[Intelligence activity feed](slices/05-intelligence-activity-feed.md).** Add a bounded feed block for recent analyses, changed assumptions, and recommendations in the current chat.
6. **[Dependency explorer](slices/06-dependency-explorer.md).** Render explicitly supplied prerequisite links among decisions, tasks, and milestones without deriving schedule effects.
7. **[Risk scenario simulator](slices/07-risk-scenario-simulator.md).** Compare conditional impacts on cost, finish date, and outcomes using explicit scenario deltas.
8. **[Recommendation trade-offs](slices/08-recommendation-tradeoffs.md).** Show stated benefits, costs, and downsides per option in the existing decision guide.
9. **[Constraint tracker](slices/09-constraint-tracker.md).** Keep supplied budget, deadline, and qualitative limits visible; compare typed values without inventing status.
10. **[What changed](slices/10-what-changed.md).** Extend the existing activity feed with explicit before/after values and supplied reasons.
11. **[Stakeholder impact map](slices/11-stakeholder-impact-map.md).** Group stated decision impacts by named stakeholder and basis.
12. **[Plan consistency check](slices/12-plan-consistency-check.md).** Present source-grounded checks across recommendation, budget, timeline, constraints, and dependencies.
13. **[Decision-ready brief](slices/13-decision-ready-brief.md).** Compose stated options, recommendation, evidence, open questions, and next step into a concise read-only block.

## Verification and review

- Keep contract validation strict for new payload fields and preserve the existing prose fallback for invalid blocks.
- Add focused contract and consumer coverage through the actual answer-to-render path. Keep local state tests tied to the existing interactive state key.
- For each visual slice, capture desktop and 375px mobile output and run `screenshot-critique` on the final candidate. The first checkpoint is the scenario list with rename and duplicate actions; later slices use deterministic preview fixtures.
- Run workspace typecheck, full tests, build, and `npm run verify:intelligent-ui` before completion.
- The root README links to this workbench as the discovery point for its slice notes.

## Out of scope

Project-level records, cross-chat or cross-device scenario libraries, risk probability/aggregate scores, inferred schedules, autonomous experiment execution, automatic decision extraction, and background event collection.

## Known issues

- The mobile composite canvas is shorter to reduce empty space above its first node. A fresh review found no clipping, but connector labels remain close to arrows and the attribution sits near the lower edge; consider spacing and attribution polish in a later visual pass.
- On narrow screens, the shared assistant response column constrains the decision log and dependency explorer, so longer text wraps more heavily. The comparison workspace also hides Quality and Weighted score columns on mobile; its evidence map identifies missing support, but the hidden-column presentation needs a separate chat-layout/table pass.
