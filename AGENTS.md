# AGENTS.md — Autonomous Execution & Multi-Agent Operating Guidelines

These are mandatory operating guidelines and architectural moats for all agents, automations, and pair-programming tasks in this repository. Every agent must adhere to these principles 100%.

---

## The 4 Core Moats

### 1. Task Decomposition (One Small Atomic Piece at a Time)
- **Never perform monolithic multi-part changes.**
- Every high-level goal must first be deconstructed into granular, self-contained subtasks.
- Complete and verify **one small atomic piece at a time** before advancing to the next.
- Small increments guarantee pinpoint accuracy, trivial rollbacks, and zero regression drift.

### 2. Single-Agent Single-Responsibility
- Each decomposed subtask must be executed by a single, focused subagent with an explicit, singular objective.
- The subagent has sole ownership of that scoped piece: reading relevant files, making the targeted change, and verifying its correctness.
- Prevent scope creep: a subagent working on component A must never touch component B.

### 3. Multi-Context Sharing & Transparent Synthesis
- The orchestrator (lead agent) coordinates context sharing across subagents.
- Context shared between agents must be concise, structured, and factual (exact file paths, type definitions, test failures, design metrics).
- Subagents communicate findings and completions back to the orchestrator, which reconciles and maintains the holistic system view.

### 4. Parallel Execution & Isolated Concurrency
- When subtasks are mutually independent (e.g. updating independent components, running simultaneous tests, research vs. implementation), launch dedicated subagents to execute in parallel.
- Dependent tasks must execute sequentially with verification gates in between.

---

## Mandatory Execution & Verification Workflow

1. **Plan & Decompose:**
   - Break incoming request into atomic milestones $M_1, M_2, \dots, M_n$.
   - Identify dependencies and opportunities for parallel subagent execution.

2. **Delegate to Single-Purpose Subagents:**
   - Launch subagents (`invoke_subagent`) with razor-sharp prompts specifying inputs, constraints, and required output.

3. **Multi-Context Aggregation:**
   - Review each subagent's output against the repository design system (editorial serif headings, `rounded-full` pill badges, `tabular-nums`, clean borders).

4. **Rigorous Quality Gate Verification:**
   - `npm run typecheck --workspaces --if-present` (must report 0 errors)
   - `npm run test --workspaces --if-present` (must pass 100% of tests)
   - `npm run build` (must build cleanly)

5. **Commit & Push (Atomic):**
   - Stage and commit only the files belonging to the verified atomic piece.
   - Maintain clean, descriptive commit messages documenting the single piece completed.

---

## Related Documentation

- [Executive Orchestrator Operating Charter (ORCHESTRATOR.md)](ORCHESTRATOR.md)
- [Production Deployment Guide (DEPLOY.md)](DEPLOY.md)
- [Repository Overview & Architecture (README.md)](README.md)
- [Autonomous Concurrency & Sync Engine (scripts/autonomous-sync.mjs)](scripts/autonomous-sync.mjs)

---

## Rule 11 (added Phase 1, 2026-11-22)

11. **Rework:** after a Verifier FAIL, fix only BLOCKING defects, in at most 2 rounds. Do not add new rules or invariants during rework. Log everything else under Known Issues.

