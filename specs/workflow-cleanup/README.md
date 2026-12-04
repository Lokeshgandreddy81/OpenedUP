# Workflow Cleanup — Multi-Agent Operating Protocol & Gate Alignment

## Status

- **Coordinator:** Coordinator session (2026-12-04)
- **Current Git Base:** `main` @ `1cc433e1` (`Simplify chat routing mode menu`)
- **Working Tree State:** Uncommitted local changes on `main`; **not committed, not merged, not pushed**.
- **Selected Integration Path:** **PR path** (dedicated PR branch, e.g., `chore/multi-agent-workflow`, after `npm test` runs outside the sandbox).
- **Overall Status:** `partially_shipped` (PR path selected; branch creation and commit are held until `npm test` runs outside the sandbox, since `tsx` hits `listen EPERM` inside this sandbox).

## Reconciliation of Prior Example Report

The earlier example snippets referenced branches (`agent/workflow-t2`), commits (`a1b2c3d`, `d4e5f6a`), workers (`docs-worker`, `backend-worker-1`, `verifier-1`), a `chat -> auth` boundary blocker, and passing core/CI gates. Inspection of the actual repository on 2026-12-04 confirmed:

- No `agent/workflow-*` branches, workflow-cleanup worktrees, or commits `a1b2c3d` / `d4e5f6a` exist.
- All actual workflow-cleanup edits live as uncommitted working-tree changes on `main` @ `1cc433e1`.
- The `chat -> auth` blocker in the example was **illustrative only**; running `npm run check:backend-domain-boundaries` against the real repository showed **no `chat -> auth` edge**, and instead surfaced **16 pre-existing untracked cross-domain edges** plus **1 resolved baseline edge** (`backend/src/domains/chat/application/chat.service.ts -> backend/src/domains/skills/application/chatSkillRuntime.ts`) in untouched backend files.

## Verified Local Changes (vs. Illustrative T1/T2 Examples)

No separate `T1`/`T2` agent branches or handoffs were executed. The verified local changes currently uncommitted on `main` (`1cc433e1`) are:

| Local Change Set                                                         | Files Touched                                                                                                                | Owner               | Branch / State                     | Status                                                                                                                              |
| :----------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- | :------------------ | :--------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| **Workflow docs & sync script** _(corresponds to illustrative T1 scope)_ | `AGENTS.md`, `ORCHESTRATOR.md`, `docs/multi-agent-workflow.md`, `scripts/autonomous-sync.mjs`, `specs/workflow-cleanup/*.md` | Coordinator session | Uncommitted on `main` (`1cc433e1`) | `in_review` (scoped checks PASS; `ORCHESTRATOR.md` Mermaid `325 Tests` labels also corrected; awaiting commit/integration decision) |
| **Root boundary script wiring** _(corresponds to illustrative T2 scope)_ | `package.json`                                                                                                               | Coordinator session | Uncommitted on `main` (`1cc433e1`) | `in_review` (script wired & unit tests 5/5 PASS; repo-wide boundary check fails on pre-existing backend drift outside this scope)   |

## Verification Evidence (2026-12-04)

All commands were run from the repository root (`/Users/lokeshgandreddy/Desktop/PEERS/journal`) with Node `v22.22.3` / npm `10.9.8`.

| Command                                                                                                                                                                                   | Result                    | Notes                                                                                                                                                                                                                                                                                                                           |
| :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run typecheck`                                                                                                                                                                       | `PASS` (exit 0)           | Built `@charan-interiors/contracts` and typechecked `contracts`, `backend`, `frontend` with 0 errors.                                                                                                                                                                                                                           |
| `npm run build`                                                                                                                                                                           | `PASS` (exit 0)           | Built `contracts`, `backend` (`dist/server.js`, `dist/scheduled-worker.js`, `dist/upload-cleanup-worker.js`), and `frontend` (`dist/index.html`).                                                                                                                                                                               |
| `npm run audit:secrets`                                                                                                                                                                   | `PASS` (exit 0)           | 0 secrets leaked across tracked files, last 50 commits, and `frontend/dist`.                                                                                                                                                                                                                                                    |
| `npx eslint scripts/autonomous-sync.mjs`                                                                                                                                                  | `PASS` (exit 0)           | 0 errors, 0 warnings on modified JS file.                                                                                                                                                                                                                                                                                       |
| `node --check scripts/autonomous-sync.mjs`                                                                                                                                                | `PASS` (exit 0)           | Valid ESM syntax.                                                                                                                                                                                                                                                                                                               |
| `node --test scripts/check-backend-domain-boundaries.test.mjs`                                                                                                                            | `PASS` (exit 0)           | 5/5 unit tests passed for the boundary-check script itself.                                                                                                                                                                                                                                                                     |
| `npx prettier --check AGENTS.md ORCHESTRATOR.md package.json scripts/autonomous-sync.mjs docs/multi-agent-workflow.md specs/workflow-cleanup/README.md specs/workflow-cleanup/choices.md` | `PASS` (exit 0)           | Initial check failed on 4 modified files; fixed in **Rework Round 1** (`npx prettier --write` on touched files only) and re-verified clean across all 7 touched files after the `ORCHESTRATOR.md` Mermaid and spec updates.                                                                                                     |
| `npm test`                                                                                                                                                                                | `FAIL / BLOCKED` (exit 1) | Blocked by macOS sandbox restriction: `tsx` cannot open its Unix domain IPC pipe (`Error: listen EPERM: operation not permitted /var/folders/.../tsx-501/*.pipe`) in all 3 workspaces. Must be run outside the sandbox before final release.                                                                                    |
| `npm run check:backend-domain-boundaries`                                                                                                                                                 | `FAIL` (exit 1)           | Pre-existing drift outside T2 write scope: 16 untracked cross-domain edges (e.g., `chat -> skills`, `chat -> conversations`, `documents/receipts/scheduled/chat -> credentials`, `conversations -> chat`, `credentials -> chat`) and 1 resolved edge (`chat.service.ts -> chatSkillRuntime.ts`). No `chat -> auth` edge exists. |
| `npm run check:feature-boundaries`                                                                                                                                                        | `FAIL` (exit 1)           | Pre-existing drift outside task scope: 24 cross-feature imports in `frontend/src/`.                                                                                                                                                                                                                                             |
| `npm run lint`                                                                                                                                                                            | `FAIL` (exit 1)           | Pre-existing repo-wide issues outside task scope: 17 errors, 179 warnings in untouched `frontend/`, `packages/contracts/`, `scripts/validate-chapter-schemas.ts`, and `tests/`.                                                                                                                                                 |

## Known Issues

1. **Pre-existing backend domain boundary drift (separate follow-up):** `npm run check:backend-domain-boundaries` fails on 16 untracked edges and 1 resolved edge in `backend/src/domains/`. Fixing or re-baselining `scripts/backend-domain-boundary-baseline.json` requires a separate, authorized backend task.
2. **Pre-existing frontend feature boundary and repo lint failures (separate follow-ups):** `npm run check:feature-boundaries` (24 violations) and repo-wide `npm run lint` (17 errors) fail in untouched files.
3. **Sandbox `tsx` IPC restriction:** `npm test` cannot run inside this sandbox (`listen EPERM` on `tsx` pipe) and remains unverified until executed outside the sandbox in an unrestricted local shell or CI.
4. **Workspace clutter (unchanged):** 38 prunable git worktrees, 40+ local branches, and tracked root patch files (`block4.patch`, `visual-pipeline-review.patch`, `tosara-spinner-preview.svg`) remain untouched pending cleanup policy approval.

## Integration Path Decision & Remaining Blocker

- **Chosen Path:** **PR path** (dedicated PR branch after `npm test` passes outside the sandbox).
- **Why not Local `main` path:** The local `main` path requires confirming the documented scheduled release path in `ORCHESTRATOR.md` is still active. Repository evidence does not confirm it is active (`.agents/team-bus.json` has been stale since `2026-11-17`, `sara-executive-orchestrator` was last seen `2026-11-11`, and no cron config exists in the repository).
- **Single Blocking Prerequisite:** Run `npm test` outside this sandbox (where `tsx` cannot open its Unix IPC pipe due to `listen EPERM`). Changes remain uncommitted on `main` until `npm test` passes outside the sandbox (or the owner authorizes creating the PR branch first so GitHub Actions CI executes `npm test`).

## Non-Blocking Follow-Ups

Recorded for separate follow-up tasks; these do **not** block this workflow change:

1. **Scheduled 7-sentinel fleet status:** Confirm whether the external crons in `ORCHESTRATOR.md` are still active or should be retired/archived.
2. **Sara's preferred update channel:** Confirm which channel Sara (Stakeholder) reads for direct updates linking to this record.
3. **Worktree, branch, and root-patch cleanup:** Decide whether to prune the 38 stale worktrees, delete merged branches, and clean up tracked root patches (`block4.patch`, `visual-pipeline-review.patch`, `tosara-spinner-preview.svg`).
4. **Pre-existing backend/frontend boundary drift & repo lint errors:** Separate authorized follow-up tasks for untouched `backend/` and `frontend/` files.

## Drafted Update to Sara (Not Sent)

> **Status:** Drafted in shared record only — **not sent**.

```markdown
**Update — Workflow Cleanup (Blocked on Out-of-Sandbox Test Run)**

- **What happened:** Multi-agent workflow protocols (`AGENTS.md`, `docs/multi-agent-workflow.md`, `ORCHESTRATOR.md`), `scripts/autonomous-sync.mjs` safety fixes, and the missing `check:backend-domain-boundaries` script in `package.json` are ready locally on `main` (`1cc433e1`, uncommitted). The Coordinator selected the **PR path**; scoped checks passed (`typecheck`, `build`, `audit:secrets`, `eslint` on changed JS, `prettier --check`, and 5/5 boundary-script unit tests).
- **Impact:** Ready to move onto a dedicated PR branch as soon as `npm test` runs outside the sandbox (currently blocked by sandbox `tsx` `listen EPERM`). Sentinel fleet status, Sara's update channel, and cleanup are logged as non-blocking follow-ups.
- **Decision needed from Sara:** None for this PR path; run `npm test` outside the sandbox (or authorize branching first so CI runs `npm test`).
- **Next step:** Run `npm test` outside the sandbox, then create the PR branch and commit.
- **Shared record:** `specs/workflow-cleanup/README.md`
```
