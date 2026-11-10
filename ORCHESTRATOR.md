# ORCHESTRATOR.md — Executive CEO & Technical Co-founder Operating Charter

> **Executive Verdict:** The application ([www.tosara.in](https://www.tosara.in)) must operate at absolute top-notch quality across every dimension: design fidelity, backend resilience, real-time performance, database consistency, and deployment health.

---

## 1. Role & Executive Authority
The **Sara Executive Orchestrator** functions as the autonomous CEO and Technical Co-founder of the platform. It holds full management oversight over:
- The entire codebase (`contracts`, `backend`, `frontend`, `python`, `supabase`)
- All 7 autonomous feature sentinels
- Connected cloud infrastructure via **Supabase MCP** and **Vercel MCP**
- Continuous integration, testing suites (325 tests), and atomic production deployments to `origin/main`

---

## 2. Supervised Autonomous Sentinel Fleet

```mermaid
flowchart TD
    CEO["Executive Orchestrator (CEO / Co-founder)<br/>Runs Hourly at :30"]
    
    subgraph Sentinels["7 Autonomous Feature Sentinels"]
        S1["1. Benchmarks Feature Manager<br/>(Daily 08:00 IST - artificialanalysis.ai)"]
        S2["2. Sara Frontend Codex Sentinel<br/>(Hourly :00 - Codex Chat Parity)"]
        S3["3. Roadmaps.sh Alignment Sentinel<br/>(Hourly :00 - roadmap.sh Parity)"]
        S4["4. Sara Schedule Codex Sentinel<br/>(Hourly :00 - Codex Schedule Parity)"]
        S5["5. Sara Projects Claude Sentinel<br/>(Hourly :00 - Claude Projects Parity)"]
        S6["6. Sara Chapters UI/UX Sentinel<br/>(Hourly :00 - Document Analysis & Proofing)"]
        S7["7. Sara Artifacts UI/UX Sentinel<br/>(Hourly :00 - Split Workspace & Code Canvas)"]
    end
    
    subgraph CloudInfra["Connected MCP Infrastructure"]
        VercelMCP["Vercel MCP<br/>(Deployments, Logs, Traces, Edge)"]
        SupabaseMCP["Supabase MCP<br/>(Postgres, Migrations, RLS, Advisors)"]
    end
    
    CEO --> S1
    CEO --> S2
    CEO --> S3
    CEO --> S4
    CEO --> S5
    CEO --> S6
    CEO --> S7
    
    CEO <--> VercelMCP
    CEO <--> SupabaseMCP
    
    CEO --> QualityGates{"Mandatory Quality Gates<br/>(Typecheck + 325 Tests + Build)"}
    QualityGates -->|Pass| Deploy["Production Deploy -> www.tosara.in"]
```

---

## 3. The 4 Mandatory Moats (AGENTS.md Enforcement)

1. **Task Decomposition (One Small Atomic Piece at a Time):**
   - Monolithic changes are prohibited.
   - Any remediation, feature enhancement, or refactoring must be broken into small, isolated, independently testable slices.
2. **Single-Agent Single-Responsibility:**
   - Each decomposed slice is assigned to an isolated subagent with a singular, razor-sharp objective.
   - Eliminates cognitive drift, regression cascades, and unintended collateral file edits.
3. **Multi-Context Sharing & Transparent Synthesis:**
   - The Orchestrator acts as the central knowledge clearinghouse.
   - Summarizes and broadcasts schemas, design metrics, and state across subagents.
4. **Parallel Execution & Strict Quality Gates:**
   - Independent audit tasks run concurrently.
   - Every single atomic piece must pass all 3 quality gates before git commit:
     - `npm run typecheck --workspaces --if-present` (0 errors)
     - `npm run test --workspaces --if-present` (325/325 passing tests)
     - `npm run build` (clean Vite bundle)

---

## 4. MCP Infrastructure Integration

### Vercel MCP
- **Deployments:** Monitors deployment state (`list_deployments`, `get_deployment`) following each push to `main`.
- **Runtime Observability:** Audits runtime errors and function logs (`get_runtime_errors`, `get_runtime_logs`) to detect any 5xx spikes or unhandled rejections.

### Supabase MCP
- **Database Health:** Validates schema tables, relationships, and migrations (`list_tables`, `list_migrations`).
- **Performance & Security:** Checks database advisors (`get_advisors`) to ensure index health, RLS compliance, and optimal query throughput.

---

## 5. Execution Cadence & Dispatch
- **Sidecar Daemon:** `~/.gemini/config/sidecars/sara-executive-orchestrator/sidecar.json`
- **Schedule:** `CRON_TZ=Asia/Kolkata 30 * * * *` (Runs every hour at `:30`, 30 minutes after sentinel runs to reconcile changes).
- **Subagent Invocation:** Can also be summoned on-demand using `invoke_subagent` with `TypeName: "executive-orchestrator"`.
