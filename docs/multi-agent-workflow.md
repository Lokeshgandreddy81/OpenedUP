# Multi-Agent Workflow & Templates

This document defines the practical operating protocol for multi-agent work in this repository. It operationalizes the principles in [AGENTS.md](../AGENTS.md) and complements [ORCHESTRATOR.md](../ORCHESTRATOR.md).

## 1. Roles and Naming

Keep roles distinct so ownership and reporting stay unambiguous:

- **Coordinator (Lead Agent):** Decomposes requests into atomic subtasks, assigns owners and write scopes, tracks dependencies, resolves cross-scope conflicts, integrates verified work, and sends updates to **Sara (Stakeholder)**.
- **Worker (Subagent / Task Session):** Owns one atomic subtask inside its assigned write scope and branch/worktree. Implements, runs local checks, and hands off factual results or blockers to the Coordinator.
- **Verifier (Independent Reviewer):** An independent session (not the Worker that wrote the change) that checks a task or slice against its Definition of Done, invariants, and required repository gates.
- **Sara (Stakeholder):** The human project lead/stakeholder who receives progress updates, blocker escalations, and closeout summaries. Do not confuse **Sara (Stakeholder)** with the **Sara** product (`www.tosara.in`) or the `sara-executive-orchestrator` automation role in [ORCHESTRATOR.md](../ORCHESTRATOR.md).

## 2. Task Assignment, Ownership, and Dependencies

1. **Create or update a shared spec record** under `specs/<feature>/README.md` (with `specs/<feature>/choices.md` for decisions) whenever a request spans multiple tasks or agents.
2. **Decompose into atomic tasks (`T1`, `T2`, ...):** Each task must have one owner, one objective, an explicit allowed write scope (files/directories), read-only inputs, constraints/invariants, and a measurable Definition of Done.
3. **Keep dependent work sequential:** If Task B consumes a contract (`packages/contracts/`), schema, migration, or shared utility changed by Task A, Task A must pass verification before Task B starts.
4. **Use parallelism selectively:**
   - Run tasks in parallel only when write scopes are disjoint and there is no shared contract dependency (for example, independent UI slices or separate backend/frontend test suites).
   - Keep tasks sequential when work is small or touches shared hotspot files (`packages/contracts/`, `backend/src/domains/chat/application/chat.service.ts`, `frontend/src/App.tsx`, root `package.json`).

## 3. Coordination, Status Sharing, and Decision Records

- **Branch/worktree isolation:** Concurrent workers should execute in isolated git worktrees on task branches (`agent/<feature>-<task-id>`) rather than editing a shared dirty working tree.
- **Shared status tracking:** Track each task in `specs/<feature>/README.md` using one of six states: `queued`, `in_progress`, `blocked`, `in_review`, `done`, `abandoned`.
- **Decision log:** Record architectural, scope, or tradeoff decisions in `specs/<feature>/choices.md` (date, decision, rationale, owner) so decisions are never trapped in private chat transcripts.
- **Strict scope boundaries:** A worker must never edit files outside its assigned write scope. If a cross-scope change is required, report a **Blocker** to the Coordinator.
- **No silent waiting:** If blocked by missing inputs, failing prerequisites, or conflicting assumptions, stop immediately, preserve WIP on the task branch, and post a **Blocker**.

## 4. Agent-to-Agent Handoffs

Every handoff (Worker -> Coordinator, Worker -> Worker, or Worker -> Verifier) must use the **Handoff** template below.

- **Ownership transfer:** Ownership transfers only when the Coordinator updates the task owner in `specs/<feature>/README.md` and the receiving agent acknowledges pickup.
- **Partial or WIP work:** Commit or preserve partial work on the task branch (`WIP(<task-id>): ...`) and state clearly what is complete vs. unfinished. Never leave uncommitted changes in a shared working tree.
- **Failed or abandoned work:** Record the failure reason or why the task was abandoned in `specs/<feature>/README.md`, keep the last commit hash for reference, and mark the task `abandoned` once superseded.
- **Changed assumptions:** If a receiving agent discovers that inputs, contracts, or requirements no longer match the assignment brief, pause implementation and report a **Blocker** to the Coordinator before editing code.

## 5. Blocker Escalation

Raise a **Blocker** immediately when:

- Required files, credentials, or decisions are missing.
- A change is needed outside the assigned write scope.
- An upstream dependency, contract, or invariant is broken.
- Two agents disagree on an interface or design decision.

Workers escalate to the **Coordinator**. The Coordinator resolves technical conflicts (and logs them in `choices.md`) or escalates to **Sara (Stakeholder)** if scope, timeline, external risk, or product policy is affected.

## 6. Independent Verification and Bounded Rework (Rule 11)

- **Worker pre-check:** Before handoff, the Worker runs the smallest owning tests plus root `npm run typecheck` (which builds `@charan-interiors/contracts` first).
- **Verifier ownership:** The Coordinator assigns an independent Verifier for multi-file, cross-workspace, or release-impacting changes. The Verifier inspects the exact branch/commit, diff scope, and gate outputs against the Definition of Done and invariants.
- **Required gates:** Align with root [package.json](../package.json) and [.github/workflows/ci.yml](../.github/workflows/ci.yml):
  - Core gates: `npm run typecheck`, `npm test`, `npm run build`
  - Additional CI gates when applicable: `npm run format:check`, `npm run lint`, `npm run check:feature-boundaries`, `npm run check:backend-domain-boundaries`, `npm run audit:secrets`, Playwright UI checks, and Python `unittest` / `ruff` when `python/` is touched.
- **Defect severity:**
  - **BLOCKING:** Breaks the Definition of Done, fails a required gate, violates a documented invariant or security rule, edits outside allowed scope without approval, or introduces a regression.
  - **NON-BLOCKING:** Style preferences, minor refactors, or follow-up improvements that do not violate the Definition of Done or invariants.
- **Bounded rework (Rule 11):**
  - After a Verifier `FAIL`, fix **only BLOCKING defects**, in **at most 2 rework rounds**.
  - Do **not** add new rules, requirements, or invariants during rework.
  - Log all non-blocking findings under `Known Issues` in `specs/<feature>/README.md`.
  - **After a failed Round 2:** Stop rework immediately and escalate to the Coordinator (and Sara if scope or schedule is impacted) to decide whether to descope, split the task, or redesign.

## 7. Progress Updates to Sara (Stakeholder)

- **Who sends updates:** **Only the Coordinator** sends updates to Sara. Workers and Verifiers report to the Coordinator so Sara receives one consolidated signal.
- **Trigger points:**
  1. **Task assignment / kickoff:** Once a multi-task plan, owners, and key dependencies are set.
  2. **Meaningful progress:** When a major slice/milestone completes or delivery risk changes (not for every routine commit).
  3. **Blocker or changed plan (immediate):** Whenever a blocker requires Sara's decision or changes scope/timeline.
  4. **Verification:** When a release candidate or major slice completes independent verification (especially if `PASS_WITH_KNOWN_ISSUES` or `FAIL` after Round 2).
  5. **Completion:** Final outcome, verification summary, known issues, and follow-up actions.
- **Shared record first:** Always write status, decisions, verification evidence, and known issues into the shared project record (`specs/<feature>/README.md`, `specs/<feature>/choices.md`, or the PR/issue) first. Keep the direct update to Sara brief and link to that shared record so no context is trapped in a private message.
- **External messaging boundary:** Do not send external messages to Sara unless explicitly instructed or using an approved notification workflow.

## 8. Final Closeout

Before closing an overall multi-agent request, the Coordinator:

1. Confirms all subtasks are `done` or explicitly `abandoned` with rationale.
2. Integrates verified task branches sequentially and confirms full repository gates pass on the combined result.
3. Records remaining `Known Issues` and follow-ups in `specs/<feature>/README.md`.
4. Notes any branch/worktree cleanup needed (only pruning/deleting branches or worktrees when authorized).
5. Posts the **Task Closeout** summary to the shared record and sends the completion update to Sara.

## 9. Copy-Ready Templates

Use only fields with known, factual values; mark unknown items explicitly as `TBD` or `N/A` rather than guessing.

### Assigning a Subtask

```markdown
### Task Assignment: <TASK-ID> — <Short Title>

- **Owner:** <agent / session name>
- **Branch / Worktree:** `<branch-name>` (base: `<commit-or-branch>`)
- **Objective:** <1–2 sentences on the single outcome>
- **Depends on:** <None | TASK-ID (verified commit)>
- **Allowed write scope:** `<path1>`, `<path2>` (do not edit outside this list)
- **Inputs & context:** `<specs/.../README.md>`, `<choices.md>`, `<key read-only files>`
- **Constraints / Invariants:** <must-hold rules, security/UI boundaries>
- **Definition of Done:**
  - [ ] <Observable behavior or artifact>
  - [ ] <Owning tests/checks pass>
  - [ ] `npm run typecheck` passes with 0 errors
- **Escalate if:** <assumption breaks, cross-scope edit needed, or blocked>
```

### Handing Work to Another Agent

```markdown
### Handoff: <TASK-ID> (<from-agent> -> <to-agent>)

- **Status:** `ready_for_review` | `partial_wip` | `blocked` | `abandoned`
- **Objective:** <What this task achieves>
- **Branch & Commit:** `<branch>` @ `<sha>` (working tree clean: yes/no)
- **Files touched:** `<path1>`, `<path2>`
- **Decisions made:** <Bullet list; link to `choices.md` if logged>
- **Constraints to preserve:** <Invariants or negative constraints>
- **Verification run:**
  - `<command>` -> `PASS` / `FAIL` / `NOT RUN` (<brief result>)
- **Blockers / Known issues:** <None | exact issue + file/line>
- **Next action for receiver:** <Exact single next step>
```

### Reporting a Blocker

```markdown
### Blocker: <TASK-ID> (<agent>)

- **Severity:** `blocking_task` | `blocking_release`
- **What is blocked:** <Exact step or assumption that failed>
- **Evidence:** <Error message, file:line, or conflicting rule>
- **What was tried:** <1–2 concise bullets>
- **Options:**
  1. <Recommended option + tradeoff>
  2. <Alternative option + tradeoff>
- **Decision / action needed from Coordinator or Sara:** <Exact choice or cross-scope change>
- **Current branch state:** `<branch>` @ `<sha>` (`clean` | `WIP committed`)
```

### Sending a Progress Update to Sara

```markdown
**Update — <Project / Feature> (<On Track | At Risk | Blocked | Verified | Complete>)**

- **What happened:** <1–2 factual sentences on progress or outcome>
- **Impact:** <Effect on scope, timeline, or release readiness>
- **Decision needed from Sara:** <None | explicit choice + timing>
- **Next step:** <Next milestone and owner>
- **Shared record:** <Link to `specs/<feature>/README.md` or PR>
```

### Returning Verification Results

```markdown
### Verification Result: <TASK-ID> — <PASS | PASS_WITH_KNOWN_ISSUES | FAIL>

- **Verifier:** <agent / session> | **Target:** `<branch>` @ `<sha>` | **Rework round:** <0 | 1 | 2>
- **Checks run:**
  - `<command>` -> `PASS` / `FAIL` / `NOT RUN`
- **Scope & hygiene check:** Only allowed files changed (`yes`/`no`); no secrets or stray files (`yes`/`no`)
- **BLOCKING defects (fix in rework):**
  - <None | [B1] `file:line` — defect and failing condition>
- **NON-BLOCKING findings (log under Known Issues; do not fix in rework):**
  - <None | [N1] description>
- **Verdict & next step:** <Approve integration | Return to <owner> for Round N rework | Escalate after Round 2>
```

### Closing Out the Overall Task

```markdown
### Task Closeout: <Feature / Request Name>

- **Final status:** `complete` | `complete_with_known_issues` | `partially_shipped`
- **Summary of outcome:** <2–3 factual sentences>
- **Integrated commits / PR:** `<sha-or-PR-link>` on `<branch>`
- **Completed subtasks:** `<T1>`, `<T2>` (owners + links)
- **Verification summary:**
  - Core gates (`typecheck`, `test`, `build`): `PASS` / `FAIL` / `NOT RUN`
  - Additional CI gates (`lint`, `format:check`, boundaries, `audit:secrets`, Playwright, Python): `PASS` / `N/A` / `NOT RUN`
- **Known issues & follow-ups:** <None | itemized list with owner>
- **Cleanup status:** Worktrees/branches pending cleanup or pruned (`pending` | `done`)
- **Sara update status:** <Drafted / Sent via approved channel> — linked to `<shared record>`
```

## 10. Unresolved Policy Decisions (Pending Owner Confirmation)

Do not assume answers to these open questions until confirmed by the repository owner:

1. **Remote push & release path for `origin/main`:** Resolved — the single enforced release path is the Executive Orchestrator daily publish (engine: explicit `--publish` + CEO id + provisioned `SARA_RELEASE_TOKEN` + 20:00–20:15 IST window, failing closed otherwise). Workers commit verified improvements locally on task branches and never push to `origin/main`; the daily release itself is executed by the scheduled CEO release workflow.
2. **Scheduled sentinel fleet status:** Whether the 7-agent fleet in [ORCHESTRATOR.md](../ORCHESTRATOR.md) and `.agents/team-bus.json` is still actively scheduled externally or should be retired.
3. **Sara's preferred update channel:** Which channel (e.g., GitHub PR/issue, Slack, email, or a dedicated status doc) Sara reads for direct updates.
4. **Worktree and branch cleanup policy:** Who is authorized to prune stale worktrees and delete merged branches, and on what cadence.
