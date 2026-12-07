# Choices — High-Severity Bug Fixes

1. **Tool-loop empty-text & clarification pause contract (T1):**
   - **Choice:** When a tool loop pauses cleanly after `ask_question` with empty prose, return `finalText: ""` (and flag `awaitingClarification` / detect settled `ask_question` with empty draft in `chat.service.ts`) so `finalizeChatPresentation` does not trigger unnecessary visual repair on prompts mentioning diagrams/charts while waiting on clarification. When tools ran without `ask_question` and the loop still exited without prose (e.g., `max_tokens` exhausted, `maxIterations` exhausted, or empty post-tool recoveries exhausted), emit an honest incomplete message instead of `"Task completed."`; when zero tools ran and text is empty, return `""` instead of `"Task completed."`.
   - **Alternative rejected:** Throwing an error on every empty post-tool exit (would erase partial/completed tool traces and task plan state in the UI).

2. **Backend domain boundary preservation for `anthropicToolLoop` (T1):**
   - **Choice:** Implement bounded `max_tokens` continuation and empty post-tool recovery directly inside `backend/src/domains/skills/application/anthropicToolLoop.ts` rather than importing helpers from `backend/src/domains/chat/`.
   - **Rationale:** Preserves `npm run check:backend-domain-boundaries` without introducing new cross-domain debt edges.

3. **`GET /api/skills/analytics` tenant isolation (T3):**
   - **Choice:** Scope `SkillRepository.getAnalytics(days, { userId })` to `identity.userId` for non-admin callers while allowing `identity.role === "admin"` to inspect global analytics (with clamped `days` between `1` and `365`).
   - **Alternative rejected:** Blocking all non-admin callers with `403` (would break the user-facing `getSkillsAnalytics` client helper for regular users viewing their own skill stats).
