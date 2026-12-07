# Medium Bug Fixes — Architectural Choices

## C1. Hydrate Persisted Image Bytes Before Message Deletion (`M1`)

- **Decision:** Hydrate missing `base64Data` (and strip `storagePath`) on the message's attachments _before_ issuing `DELETE /api/conversations/:id/messages/:messageId` in `handleEditMessage`.
- **Rationale:** `DELETE` removes both the database message row and unreferenced upload files on disk; hydrating via `/api/conversations/:id/messages/:messageId/attachments/:idx` (or `previewUrl`) before `DELETE` keeps the existing upload cleanup intact while preserving image payloads on resend (`chatImageAttachments` requires `base64Data`). Extracted into a small helper so it is unit-tested independently of React DOM rendering.

## C2. Unify `normalizeBaseUrl` in `platform/config` (`M5`)

- **Decision:** Move/export the strict `normalizeBaseUrl` validator in `backend/src/platform/config/index.ts` (re-exported by `llm.service.ts` for existing callers) rather than importing `chat/providers/llm.service.ts` from `domains/scheduled`.
- **Rationale:** Preserves `scripts/backend-domain-boundary-baseline.json` (no new cross-domain edges added) while giving `scheduledTaskService` and `scheduledTask.controller` one single source of truth for HTTPS/private-IP URL validation.

## C3. Run ID Format Alignment (`M4`)

- **Decision:** Standardize run ID validation across `activeRunSteering.ts` and `chatStreamReplay.ts` on path-safe ASCII characters (`/^[A-Za-z0-9._-]{8,128}$/` rejecting `.`, `..`, leading `.`, and `..` substrings) so dotted run IDs work seamlessly across replay and steering while remaining immune to path traversal. Note: client/run-ID generators use `chat-...` (>=8 chars); keeping `{1,128}` only if existing `chatStreamReplay` tests pass short IDs like `"run-1"`! Let's check existing test IDs before locking min length.

## C4. Scratch Skill Execution & Cleanup (`M6`)

- **Decision:** Route `testScratchSkill` script execution through `executeSandboxTool("bash", ...)` with POSIX single-quote escaping (`shellQuote`) instead of raw `executeBash`, and remove the temporary scratch skill directory on disk in `finally`.
- **Rationale:** `executeSandboxTool` dispatches to `VercelSandboxExecutor` when `VERCEL=1`, mounting `/mnt/skills/user/<name>/...`, and quoting neutralizes spaces/metacharacters.
