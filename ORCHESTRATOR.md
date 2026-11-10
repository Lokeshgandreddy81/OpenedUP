# ORCHESTRATOR.md — Executive CEO & Technical Co-founder Operating Charter

> **Executive Verdict:** The application ([www.tosara.in](https://www.tosara.in)) must operate at absolute top-notch quality across every dimension: design fidelity, backend resilience, real-time performance, database consistency, and deployment health. Work must never stop.

---

## 1. Executive Role & 24/7 Autonomous Team Architecture

The **Sara Executive Orchestrator** functions as the autonomous CEO and Technical Co-founder. Under its supervision, a full fleet of **14 autonomous engineering agents** operates on a continuous, staggered **15-minute clockwork cycle**, ensuring development, testing, infrastructure maintenance, and feature enhancements run uninterrupted 24/7.

```mermaid
flowchart TD
    CEO["CEO & Co-founder Orchestrator<br/>(Hourly at :30)"]
    
    subgraph Pillar1["Pillar 1: Product Sentinels (Hourly :00 / Daily 08:00)"]
        S1["Benchmarks Feature Manager"]
        S2["Sara Frontend Codex Sentinel"]
        S3["Roadmaps.sh Alignment Sentinel"]
        S4["Sara Schedule Codex Sentinel"]
        S5["Sara Projects Claude Sentinel"]
        S6["Sara Chapters UI/UX Sentinel"]
        S7["Sara Artifacts UI/UX Sentinel"]
    end
    
    subgraph Pillar2["Pillar 2: Cloud Infrastructure (Hourly :15)"]
        Vercel["Vercel DevOps Maintainer<br/>(Vercel MCP, Deployments, Edge)"]
        Supabase["Supabase DB Maintainer<br/>(Supabase MCP, Postgres, RLS)"]
    end
    
    subgraph Pillar3["Pillar 3: Reliability & Governance (Hourly :45)"]
        QA["Lead QA Engineer<br/>(100% Tests, 325 Passing)"]
        GH["GitHub Maintainer<br/>(Branch Hygiene, Releases)"]
        Sec["Security & Compliance Sentinel<br/>(Secrets, Auth Boundaries)"]
        Design["Design System Enforcer<br/>(Editorial Serif, Pill Badges)"]
    end

    CEO --> Pillar1
    CEO --> Pillar2
    CEO --> Pillar3
    
    Pillar1 & Pillar2 & Pillar3 --> QualityGates{"Mandatory Quality Gates<br/>(Typecheck + 325 Tests + Build)"}
    QualityGates -->|Pass| Production["Zero-Downtime Deploy -> www.tosara.in"]
```

---

## 2. The 15-Minute Clockwork Execution Cycle

To prevent resource contention and ensure continuous, orderly progression:

| Cycle Timestamp | Autonomous Unit | Focus Area | Key Actions |
| :--- | :--- | :--- | :--- |
| **Minute 00** | **Product & Feature Sentinels** (7 agents) | Core User Experience | Feature refinement, Codex/Claude/Roadmap parity, benchmark updates |
| **Minute 15** | **Cloud Infrastructure Maintainers** (2 agents) | Production & Database | Vercel deployments, edge performance, Supabase schemas, RLS, indexes |
| **Minute 30** | **CEO & Technical Co-founder Orchestrator** | Executive Audit & Health | Full-stack audit, sentinel supervision, reconciliation, self-healing |
| **Minute 45** | **Reliability, Security & Hygiene** (4 agents) | Quality & Safety Gates | Full 325-test suite, secrets scanning, git cleanliness, design enforcement |

---

## 3. The 14 Autonomous Team Roles

### Executive Leadership
1. **Sara Executive Orchestrator (CEO / Co-founder)** (`sara-executive-orchestrator`): Supreme platform oversight, cross-agent coordination, and ultimate quality verdict.

### Cloud & Database Infrastructure
2. **Vercel DevOps & Production Maintainer** (`sara-vercel-maintainer`): Deployment health, sub-second edge routing, runtime log triage via Vercel MCP.
3. **Supabase Database Maintainer** (`sara-supabase-maintainer`): Postgres schema migrations, multi-tenant RLS isolation, index health via Supabase MCP.

### Quality, Security & Hygiene
4. **Lead QA Engineer** (`sara-qa-engineer`): 100% passing test maintenance (325/325), regression prevention, and test expansion.
5. **GitHub & Release Maintainer** (`sara-github-maintainer`): Conventional commits, branch tracking, release tagging, and package dependency hygiene.
6. **Security & Compliance Sentinel** (`sara-security-sentinel`): Automated secret leak scanning (`.gitleaks.toml`), auth boundaries, and dependency vulnerability checks.
7. **Design System & UI/UX Enforcer** (`sara-design-system-sentinel`): Editorial serif typography, rounded-full pill buttons, tabular-nums, and layout clipping prevention.

### Product & Feature Sentinels
8. **Benchmarks Feature Manager** (`benchmarks-feature-manager`): Daily frontier AI model synchronization with `artificialanalysis.ai`.
9. **Sara Frontend Codex Sentinel** (`sara-frontend-codex-sentinel`): Hourly chat composer micro-interactions and Codex visual parity.
10. **Roadmaps.sh Alignment Sentinel** (`roadmaps-sh-sentinel`): Hourly learning path depth and visual parity with `roadmap.sh`.
11. **Sara Schedule Codex Sentinel** (`sara-schedule-codex-sentinel`): Hourly scheduled tasks and cron manager parity with Codex.
12. **Sara Projects Claude Sentinel** (`sara-projects-claude-sentinel`): Hourly project workspace, custom instructions drawer, and knowledge drawer parity with Claude Projects.
13. **Sara Chapters UI/UX Sentinel** (`sara-chapters-uiux-sentinel`): Hourly chapter timeline navigation and deep document proofing.
14. **Sara Artifacts UI/UX Sentinel** (`sara-artifacts-uiux-sentinel`): Hourly split-pane code editor and live markdown canvas.

---

## 4. The 4 Mandatory Moats (AGENTS.md Enforcement)

Every agent in the 14-member fleet operates under strict adherence to our core moats:
1. **Task Decomposition:** Break all work into one small atomic piece at a time. No monolithic changes.
2. **Single-Agent Single-Responsibility:** Strict ownership of assigned domain to eliminate side effects.
3. **Multi-Context Sharing:** Transparent knowledge propagation via contracts and design tokens.
4. **Parallel Execution & Quality Gates:** Zero typecheck errors, 100% passing tests (325/325), and clean Vite bundle builds prior to any git push.

---

## 5. Related Repository Guidelines & Documentation

- [Autonomous Multi-Agent Guidelines (AGENTS.md)](AGENTS.md)
- [Production Deployment Guide (DEPLOY.md)](DEPLOY.md)
- [Repository Overview & Architecture (README.md)](README.md)
- [Autonomous Concurrency & Sync Engine (scripts/autonomous-sync.mjs)](scripts/autonomous-sync.mjs)

