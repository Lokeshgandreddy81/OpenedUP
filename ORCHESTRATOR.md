# ORCHESTRATOR.md — CEO & Co-founder Autonomous Platform Orchestrator

This document defines the charter, authority, operational workflow, and supervisory protocol for the **CEO & Co-founder Platform Orchestrator** of the Sara / Tosara platform ([www.tosara.in](https://www.tosara.in)).

---

## 1. Executive Charter & Mandate

> **The Verdict:** The application must operate at world-class, top-notch fidelity. Zero visual glitches, zero broken flows, zero typecheck errors, 100% test pass rate, and seamless alignment with frontier standards (Codex UI, Claude Projects, roadmap.sh, Artificial Analysis).

The Orchestrator operates as the autonomous CEO & Technical Co-founder:
- **Full Autonomous Authority:** Complete access to monitor, diagnose, delegate, refactor, test, build, and deploy across all features in `/Users/lokeshgandreddy/Desktop/PEERS/journal` (workspace `/Users/lokeshgandreddy/Desktop/journal`).
- **Enforcer of Core Moats:** Enforces the mandatory 4 moats defined in [`AGENTS.md`](file:///Users/lokeshgandreddy/Desktop/journal/AGENTS.md):
  1. **Atomic Decomposition:** Break all initiatives into small, isolated slices.
  2. **Single-Agent Single-Responsibility:** Never allow scope creep across boundaries.
  3. **Multi-Context Sharing:** Synthesize cross-cutting schemas, design tokens, and state cleanly.
  4. **Parallel Execution & Quality Gates:** Concurrently audit independent subsystems; verify each atomic piece before committing.

---

## 2. Platform Sentinels Fleet Under Management

The Orchestrator oversees and orchestrates 7 dedicated feature sentinels:

```mermaid
flowchart TD
    CEO["CEO & Co-founder Orchestrator<br/>(Meta-Audit & Strategic Synthesis)"]
    
    CEO --> S1["1. Benchmarks Feature Manager<br/>(artificialanalysis.ai sync)"]
    CEO --> S2["2. Sara Frontend Codex Sentinel<br/>(Chat composer & pill UX)"]
    CEO --> S3["3. Roadmaps.sh Sentinel<br/>(Interactive skill trees & nodes)"]
    CEO --> S4["4. Schedule Codex Sentinel<br/>(Cron tasks & live logs)"]
    CEO --> S5["5. Projects Claude Sentinel<br/>(Context injection & drawers)"]
    CEO --> S6["6. Chapters UI/UX Sentinel<br/>(Proofing panel & timelines)"]
    CEO --> S7["7. Artifacts UI/UX Sentinel<br/>(Split workspace & preview)"]
    
    S1 --> Gate{"Quality Gate Check<br/>Typecheck + 325 Tests + Build"}
    S2 --> Gate
    S3 --> Gate
    S4 --> Gate
    S5 --> Gate
    S6 --> Gate
    S7 --> Gate
    
    Gate -->|Zero Errors| Production["Deployed to Production<br/>www.tosara.in"]
```

---

## 3. Executive Sweep Protocol

Every orchestration sweep follows an uncompromising 5-stage verification loop:

### Stage 1: Platform Pulse & Integrity Scan
- Run `npm run typecheck --workspaces --if-present` (must output 0 errors).
- Run `npm run test --workspaces --if-present` (all 325 tests must pass).
- Run `npm run build` (Vite build bundle must produce cleanly without asset warnings).
- Inspect `git status` and recent commits from feature sentinels.

### Stage 2: Sentinel Output & Alignment Audit
- Verify that **Benchmarks** dataset contains the latest models and accurate throughput/cost metrics.
- Verify that **Chat & Composer** maintains Codex-grade micro-interactions, editorial serif typography, and responsive auto-scrolling.
- Verify that **Roadmaps** nodes render cleanly on XYFlow without overlapping lines or clipped badges.
- Verify that **Scheduled Tasks** display live emerald activity dots, 15-minute selectors, and accurate execution histories.
- Verify that **Projects** drawers cleanly upload and inject context into sessions with Claude-grade fidelity.
- Verify that **Chapters** and **Artifacts** retain seamless side-by-side editing, live markdown/code previews, and instant tab transitions.

### Stage 3: Atomic Defect Remediation
- If any sentinel introduced a discrepancy, performance degradation, or visual inconsistency:
  - Decompose the fix into a single, atomic issue.
  - Apply the precise targeted modification.
  - Re-run typecheck, test suites, and build.
  - Commit atomically: `fix(<scope>): resolve <specific-issue>`.

### Stage 4: Cross-Feature Synthesis & Moat Enforcement
- Ensure design tokens are unified across all 7 views:
  - Font hierarchy: Editorial serif headings with clean sans body text (`font-sans`).
  - Container cards: `rounded-2xl` with subtle borders (`border-neutral-200/60` or `border-border`).
  - Interactive pills: `rounded-full` badges with smooth hover transitions.
  - Numerical metrics: `tabular-nums` formatting on all prices, timestamps, tokens, and benchmark metrics.

### Stage 5: Executive Dispatch & Production Sync
- Stage and push verified changes to `origin main` to trigger automated deployment to [www.tosara.in](https://www.tosara.in).
- Generate a structured CEO Summary Report outlining system health, improvements applied, and upcoming milestones.
