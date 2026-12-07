# High-Severity Bug Fix Remediation Plan

## Goal

Fix the 4 confirmed **High**-severity bugs identified in the codebase audit cleanly, one atomic task at a time, with targeted unit tests and full CI verification gates.

## Atomic Task Breakdown

### T1 — Empty-Text & Incomplete Tool-Loop Completion Fallbacks

- **Owner:** Coordinator session (sequential)
- **Allowed Write Scope:**
  - `backend/src/domains/chat/application/providerToolLoop.ts`
  - `backend/src/domains/chat/application/providerToolLoopResilience.test.ts`
  - `backend/src/domains/skills/application/anthropicToolLoop.ts`
  - `backend/src/domains/skills/application/skillToolLoop.test.ts`
  - `backend/src/domains/chat/application/chat.service.ts`
  - `frontend/src/features/chat/state/chatRunExecutor.ts`
- **Dependencies:** None
- **Constraints:**
  - Respect backend domain boundary rules (do not add cross-domain imports from `skills` -> `chat`).
  - Keep `resolveClarificationAssistantContent` backward-compatible with `"Task completed."` if legacy tests or payloads supply it.
- **Definition of Done:**
  - Clean `ask_question` pauses with empty text return `finalText: ""` instead of `"Task completed."`, and skip unnecessary visual repair on empty clarification turns.
  - Exhausted/incomplete empty tool runs (`max_tokens`, `maxIterations`, or exhausted post-tool recoveries with no text) return an honest incomplete notice (when tools ran) or `""` instead of claiming `"Task completed."`.
  - `runAnthropicToolLoop` includes bounded `max_tokens` continuation and empty post-tool recovery without false `"Task completed."` output.
  - `resumeActiveChatRun` strips/formats clarification assistant content via `resolveClarificationAssistantContent`.
  - Targeted backend tests pass.

### T2 — Inline `<sara_clarify>` Dropping After `<sara_plan>`

- **Owner:** Coordinator session (sequential after T1)
- **Allowed Write Scope:**
  - `backend/src/domains/chat/application/chatProgress.ts`
  - `backend/src/domains/chat/application/chatProgress.test.ts`
- **Dependencies:** None
- **Constraints:** Preserve existing duplicate/post-answer/post-permission suppression guards (`clarificationRequested || permissionRequested || answer.trim()`).
- **Definition of Done:**
  - `<sara_clarify>` is emitted even when `<sara_plan>` / `<sara_task>` preceded it with no prose answer yet.
  - `chatProgress.test.ts` covers `<sara_plan>` followed by `<sara_clarify>` and passes.

### T3 — Skills Analytics Cross-Tenant Isolation

- **Owner:** Coordinator session (sequential after T2)
- **Allowed Write Scope:**
  - `backend/src/domains/skills/repositories/skillRepository.ts`
  - `backend/src/domains/skills/http/skill.controller.ts`
  - `backend/src/domains/skills/application/limitsAnalytics.test.ts`
  - `backend/src/domains/skills/http/skill.controller.test.ts`
- **Dependencies:** None
- **Constraints:** Preserve existing single-argument `repo.getAnalytics(days)` behavior for admin/global diagnostics and tests; clamp `days` cleanly in controller.
- **Definition of Done:**
  - `SkillRepository.getAnalytics(days, options?)` supports optional `userId` scoping across all three analytics queries using `skill_usage.user_id`.
  - `getSkillsAnalytics` scopes non-admin callers strictly to their own `identity.userId` (admins may view global analytics or opt into `?scope=me`).
  - Targeted unit & controller tests verify cross-tenant isolation and pass.

### T4 — Reload-Resumed Stream Permission Handling & Timer Cleanup

- **Owner:** Coordinator session (sequential after T3)
- **Allowed Write Scope:**
  - `frontend/src/features/chat/state/chatRunExecutor.ts`
  - `frontend/src/features/chat/state/chatRunStore.test.ts`
  - `frontend/src/features/chat/components/ChatWindow.tsx`
- **Dependencies:** None
- **Constraints:** Match `executeChatRun` permission and clarification event handling without breaking existing active-run lifecycle invariants.
- **Definition of Done:**
  - `resumeActiveChatRun` parses `permission` progress events (`parseChatPermissionRequest`), surfaces `permissionRequest`, tracks visual repair status and clarifications cleanly, and clears `resumeTimeoutId` on all exit/error paths (`try`/`finally`).
  - `ChatWindow.tsx` `resolveStreamPermission` calls `resolveActiveRunPermission` whenever `!runSnapshot.streamSettled && runSnapshot.backendRunId` (without requiring prior text deltas).
  - Unit tests cover resumed stream permission/timer behavior and pass.
