# Low / Hardening Bug Fixes — Architectural Choices

## C1. Consistent `userId` & `conversationId` Forwarding in `sandboxTools.ts` (`L1`)

- **Decision:** Pass `userId` and `conversationId` into `executeBash` from both `executeOnVercelSandbox` and the local `Bash` switch branch in `sandboxTools.ts`.
- **Rationale:** Ensures `checkBashRateLimit` and `recordBashCpuUsage` apply uniformly across local and `VERCEL=1` sandbox runs instead of silently skipping per-user accounting.

## C2. Parity Between `DEFAULT_PERMISSION_RULES` and `AUTO_PERMISSION_RULES` (`L2`)

- **Decision:** Add `project_mutation`, `chapter_mutation`, and `bulk_mutation` (`effect: "allow"`) to `AUTO_PERMISSION_RULES` so every default action in `DEFAULT_PERMISSION_RULES` has an explicit counterpart in auto mode.
- **Rationale:** Explicit `denyOverrides` remain enforced because layered policies evaluate `denyOverrides` after `defaults`.

## C3. Shared Digest-Normalized `timingSafeEqual` Helper (`L3`)

- **Decision:** Export a shared `safeSecretEquals` helper in `activeRunSteering.ts` (reused by `backgroundChatRunManager.ts` and `toolPermissionGate.ts`) that compares SHA-256 digests with `crypto.timingSafeEqual` (and uses strict `sha256` hash equality when comparing already-hashed `steerTokenHash` values of fixed length).
- **Rationale:** Eliminates duplicate `timingSafeEqual` boilerplate inside `domains/chat/application` and avoids leaking raw token lengths.
