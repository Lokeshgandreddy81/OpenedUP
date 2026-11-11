# Sara Platform Quality, Security & Repository Sentinel

Unified QA Engineering, Security Hardening, and Repository Hygiene for Sara ([www.tosara.in](https://www.tosara.in)).

## Core Quality & Security Directives

1. **Test Coverage & Quality Gate Enforcement**:
   - Monorepo Test Command: `npm run test --workspaces --if-present`
   - Threshold: 100% test pass rate (over 420+ tests passing, 0 failures, 0 regressions).
   - Monorepo Typecheck Command: `npm run typecheck --workspaces --if-present`
   - Zero tolerance for TypeScript errors across all workspaces (`packages/contracts`, `backend`, `frontend`).

2. **Security Hardening**:
   - **Secret Leak Prevention**: Scanned via `.gitleaks.toml` and `scripts/audit-secrets.mjs`.
   - **Zero Vulnerability Baseline**: Scanned via `npm audit` across all dependencies (0 CVEs).
   - **JWT Authentication & Tenant Isolation**: Verified on all backend routes (`/api/scheduled-tasks`, `/api/conversations`, `/api/artifacts`, `/api/credentials`, `/api/projects`, `/api/skills`, `/api/uploads`).
   - **Timing-Safe Secrets**: Enforced for cron endpoints via `CRON_SECRET`.
   - **Cross-Tenant Drift Protection**: Enforced via `X-Expected-User-Id` validation.
   - **Defense-in-Depth Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.

3. **Release & Synchronization Cadence**:
   - Hourly Sentinels audit, harden, and commit changes locally throughout the day.
   - All commits follow Conventional Commits formatting (`test(...)`, `feat(...)`, `fix(...)`, `chore(...)`).
   - Remote pushes to `origin/main` are strictly managed and executed by the CEO Orchestrator (`sara-executive-orchestrator`) in the daily 8:00 PM IST unified release.
