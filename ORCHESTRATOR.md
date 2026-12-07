# ORCHESTRATOR.md — Executive CEO & Technical Co-founder Operating Charter

> **Scope & Naming Note:** This charter governs the scheduled autonomous sentinel fleet for the **Sara** application ([www.tosara.in](https://www.tosara.in)). The `sara-executive-orchestrator` role is an automation persona, distinct from **Sara (Stakeholder)**. For ad hoc multi-agent feature work, handoffs, blockers, verification, and stakeholder updates to Sara, follow [AGENTS.md](AGENTS.md) and [docs/multi-agent-workflow.md](docs/multi-agent-workflow.md).
>
> **Release Policy (Scheduled Fleet):** Within the scheduled fleet, only `sara-executive-orchestrator` may push to `origin/main`, and only with an explicit `--publish` flag, a provisioned `SARA_RELEASE_TOKEN` (never committed), and inside the daily 20:00–20:15 IST release window. Individual sentinels commit verified improvements locally only. _(Status note: confirm externally whether the scheduled sentinel crons are currently active and whether `origin/main` uses direct pushes or PR merges.)_

---

## 1. Executive Fleet Architecture: The 7 Core Powerhouses

To maintain maximum intensity without operational friction or deployment thrashing, the engineering organization is concentrated into **7 specialized powerhouses**:

```mermaid
flowchart TD
    CEO["1. CEO & Technical Co-founder Orchestrator<br/>(Daily 8:00 PM IST Release & Push)"]

    subgraph DailySentinels["6 Autonomous Daytime Sentinels (Continuous Local Refinement)"]
        S1["2. Cloud Infrastructure & Database Sentinel<br/>(Hourly :15 - Vercel & Supabase MCPs)"]
        S2["3. Platform Quality, Security & Repo Sentinel<br/>(Hourly :45 - Test Suite, Secrets, Hygiene)"]
        S3["4. Benchmarks & AI Models Feature Manager<br/>(Daily 08:00 - artificialanalysis.ai Sync)"]
        S4["5. Roadmaps & Learning Paths Sentinel<br/>(Hourly :00 - roadmap.sh Parity)"]
        S5["6. Codex Chat & Design System Sentinel<br/>(Hourly :00 - Composer & Serif Polish)"]
        S6["7. Workspace & Studio Sentinel<br/>(Hourly :30 - Projects, Schedule, Chapters, Artifacts)"]
    end

    S1 & S2 & S3 & S4 & S5 & S6 -->|Verified Local Commits| LocalBranch["Local Main Branch (Staged Improvements)"]
    LocalBranch --> CEO

    CEO --> QualityGates{"Mandatory Quality Gates<br/>(Typecheck + Tests + Build)"}
    QualityGates -->|Pass 8:00 PM IST| Production["Single Daily Release Push -> www.tosara.in"]
```

---

## 2. The 7 Autonomous Roles & Scopes

|   #   | Role & Sentinel                                                                     | Cadence                                  | Consolidated Responsibilities                                                                                                                                                  | Remote Push Authority |
| :---: | :---------------------------------------------------------------------------------- | :--------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------: |
| **1** | **Sara Executive Orchestrator (CEO / Co-founder)**<br>`sara-executive-orchestrator` | Daily at `8:00 PM IST`<br>(`0 20 * * *`) | Full platform audit, Vercel deployment health, Supabase DB advisors, sentinel reconciliation, quality gate validation, and **the single daily push to `origin/main`**.         |  **SOLE AUTHORITY**   |
| **2** | **Cloud Infrastructure & Database Sentinel**<br>`sara-cloud-infra-sentinel`         | Hourly at `:15`<br>(`15 * * * *`)        | Unifies Vercel DevOps + Supabase DB Maintainer: audits routing, bundle size, edge functions, runtime logs, Postgres schemas, migrations, and RLS policies.                     |   Local commit only   |
| **3** | **Platform Quality, Security & Repo Sentinel**<br>`sara-platform-quality-sentinel`  | Hourly at `:45`<br>(`45 * * * *`)        | Unifies QA Engineering + Security + GitHub Maintainer: maintains 100% test pass rate, zero typecheck errors, scans `.gitleaks.toml`, verifies JWT auth guards.                 |   Local commit only   |
| **4** | **Benchmarks & AI Models Feature Manager**<br>`benchmarks-feature-manager`          | Daily at `8:00 AM IST`<br>(`0 8 * * *`)  | Synchronizes frontier AI models, throughput benchmarks, pricing metrics, and coding agent leaderboards with `artificialanalysis.ai`.                                           |   Local commit only   |
| **5** | **Roadmaps & Learning Paths Sentinel**<br>`roadmaps-sh-sentinel`                    | Hourly at `:00`<br>(`0 * * * *`)         | Refines interactive learning trees, topic structures, prerequisite nodes, and XYFlow visual parity with `roadmap.sh`.                                                          |   Local commit only   |
| **6** | **Codex Chat & Design System Sentinel**<br>`sara-codex-frontend-sentinel`           | Hourly at `:00`<br>(`0 * * * *`)         | Unifies Frontend Codex + Design System: floating/docked composer, auto-resizing textarea, model pills, token counters + editorial serif headings, pill buttons, tabular-nums.  |   Local commit only   |
| **7** | **Workspace & Studio Sentinel**<br>`sara-workspace-studio-sentinel`                 | Hourly at `:30`<br>(`30 * * * *`)        | Unifies Claude Projects (knowledge files, instructions) + Codex Schedule (15-min cron tasks) + Chapters (document proofing timeline) + Artifacts (split code/markdown editor). |   Local commit only   |

---

## 3. The Single Daily Release Protocol (8:00 PM IST)

To eliminate deployment thrashing, Vercel build queue congestion, and broken intermediate states:

1. **Throughout the Day (00:00 - 19:59 IST):**
   - The 6 Sentinels continuously audit and refine their designated components.
   - When a Sentinel makes an improvement, it calls:
     ```bash
     node scripts/autonomous-sync.mjs "<agent-id>" "<commit-message>" <files>
     ```
   - The engine validates the core quality gates (`npm run typecheck`, `npm test`, `npm run build`), creates a verified local commit, and records telemetry to `.agents/team-bus.json`.
   - **No push is made to GitHub.**

2. **At 8:00 PM IST Daily (20:00–20:15 IST window):**
   - The **CEO Orchestrator** wakes up via cron (`CRON_TZ=Asia/Kolkata 0 20 * * *`).
   - Executes a full end-to-end audit of all local commits created during the day.
   - Runs final comprehensive regression checks (`npm run typecheck`, `npm test`, `npm run build`, and applicable CI checks from `.github/workflows/ci.yml` — 100% tests passing, zero TypeScript errors, clean production build).
   - Audits Vercel and Supabase MCP connectivity.
   - Executes the **single daily push to `origin/main`** by invoking:
     ```bash
     SARA_RELEASE_TOKEN="<release-job secret>" node scripts/autonomous-sync.mjs \
       "sara-executive-orchestrator" "<commit-message>" <files> --publish
     ```
     The engine fails closed unless the invocation carries `--publish`, the CEO id, a valid `SARA_RELEASE_TOKEN`, and the current time is inside the release window. It then deploys the complete day's verified upgrades cleanly to [www.tosara.in](https://www.tosara.in).

---

## 4. The 4 Mandatory Moats ([AGENTS.md](AGENTS.md))

Every agent strictly executes within these boundaries:

1. **Task Decomposition:** Every change is broken down into small atomic units; no monolithic multi-file rewrites.
2. **Single-Agent Single-Responsibility:** Scoped ownership per sentinel to eliminate cross-feature side effects.
3. **Multi-Context Sharing:** All agent heartbeats and telemetry are coordinated via `.agents/team-bus.json`.
4. **Parallel Execution & Quality Gates:** Concurrently verified; zero regressions tolerated.
