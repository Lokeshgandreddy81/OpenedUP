# Sara service decomposition

## Next Agent Prompt

You are continuing the active microservices goal. **Current status:** architecture direction and the Feedback API wire contract are recorded; no service is independently deployed yet. Last updated 2026-11-25 (Asia/Kolkata).

**Next pickup:** restore project-scoped access, then finish [Slice 00: production topology and ownership baseline](slices/00-production-baseline.md). Confirm which scheduler actually owns production work and record service/project/runtime/environment names without values. Then create the separate Feedback Vercel project and exercise the contract in Preview before any production route change.

**Known blockers:** repository docs disagree about scheduled-task execution (Northflank jobs versus Vercel Cron). The Vercel Production deployment was previously verified at commit `f059b2c`; current project-scoped Vercel and Supabase MCP calls are denied. Vercel team `sara-80db` must be reauthorized in Codex, and Supabase access must be enabled for project `oaxekunsmelexpcgjaia`. Do not use another access path or alter cron, worker schedules, or production routes until access is restored and the live owner is known.

**Global TODO:**

- [ ] Verify actual production worker/scheduler and storage ownership — [Slice 00](slices/00-production-baseline.md)
- [x] Define and exercise the Feedback API request/response contract in shared Zod schemas, OpenAPI, and the backend HTTP lifecycle test — [Slice 01](slices/01-feedback-api-pilot.md)
- [x] Add a Feedback-only app, server entrypoint, and isolated production PostgreSQL gate — [Slice 01](slices/01-feedback-api-pilot.md)
- [x] Redact feedback content and contact details from notification lifecycle logs — [Slice 01](slices/01-feedback-api-pilot.md)
- [x] Reject invalid supplied bearer tokens while keeping no-token guest access — [Slice 01](slices/01-feedback-api-pilot.md)
- [ ] Deploy Feedback independently and route only its existing paths through the frontend gateway — [Slice 01](slices/01-feedback-api-pilot.md)
- [ ] Move document parsing behind a separate compute and deployment boundary — [Slice 02](slices/02-document-processing.md)
- [ ] Establish the single scheduler owner and isolate scheduled/cleanup workers — [Slice 03](slices/03-background-workers.md)
- [ ] Extract chat only after credential, conversation, and streaming contracts are proven — [Slice 04](slices/04-chat-and-credentials.md)
- [ ] Reassess service-owned database schemas only with measured need and a reversible plan — [Slice 05](slices/05-data-ownership.md)

Update this section before ending each implementation pass.

## Goal and decisions

Transform Sara from a Vercel-hosted modular monolith into an incrementally decomposed, independently deployable product with explicit API, identity, data, operational, and failure boundaries. Keep the current user experience working throughout the migration.

The user chose **keep the frontend on Vercel and use separate Vercel projects for independently deployed services**. The existing Vercel project uses Vercel Services for its frontend and backend; those parts share a deployment lifecycle. New service projects should live in this monorepo and deploy/roll back independently. Keep browser requests under the existing `/api/*` paths through a Vercel gateway/proxy while each service is introduced. Vercel documents external rewrites as reverse proxies and Related Projects as the way to map preview and production project URLs; validate this in Preview before production cutover ([external rewrites](https://vercel.com/docs/routing/rewrites), [monorepo Related Projects](https://vercel.com/docs/monorepos)).

User constraints carried into this goal:

- Preserve current API behavior, user-visible flows, and existing data during migration.
- Keep Supabase Postgres as the production system of record initially. Do not split, drop, or rewrite tables as a prerequisite to the first service.
- Keep `BYOK_ENCRYPTION_KEY` unchanged. Do not copy it into a service that does not need credential decryption.
- Never print, log, or commit database passwords, provider keys, service-role keys, OAuth tokens, or encryption keys.
- Make only additive, evidence-backed migrations. If a destructive step is proposed, stop and provide the exact step plus a backup/restore plan first.
- Every cutover needs a tested rollback route to the previous backend. Never claim data moved without checking rows and user ownership.

## Current architecture (verified from repo and production)

- Workspaces: `frontend`, `backend`, and `packages/contracts`.
- The Vercel project `openedup` serves the Vite frontend and a container backend through Vercel Services in one project. `vercel.json` sends `/api/*` to the backend service and all other routes to the frontend. This is already a frontend/backend split, but not independent API-domain deployments.
- The backend is one Express process. `backend/src/app.ts` mounts identity, chat, conversations, documents, receipts, scheduled tasks, skills, projects, feedback, credentials, artifacts, and other routers behind shared middleware.
- Domains have folders and repository conventions, but they share a process, the `DatabaseClient` singleton, and Supabase Postgres. Logical folders alone do not establish deployment or data ownership.
- Supabase Auth remains the user identity provider. The backend currently validates bearer tokens. Supabase Storage holds private uploads and generated files.
- Health and readiness returned `driver: postgres` and `persistentStorageReady: true` on 2026-11-25. Vercel showed commit `f059b2c` as the Ready Production deployment.
- `packages/contracts` and `packages/docs/api/openapi.yaml` are present. OpenAPI documents `/api/parse-pdf-chapters` and scheduled routes but does not yet document every document endpoint such as `/api/chapter-corrections`; verify coverage before routing an extracted service.
- The repository has separate scheduled-worker and upload-cleanup-worker entrypoints. `README.md` describes Northflank scheduled jobs, while `DEPLOY.md` and `vercel.json` describe authenticated Vercel Cron schedules. Production execution ownership is not proven by those files and remains Slice 00.
- The backend `Dockerfile` previously baked credential-like runtime `ENV` defaults, including a committed `BYOK_ENCRYPTION_KEY` and a Supabase URL pointing at a different project reference. Those defaults have been removed; secrets must now be injected at runtime (Vercel Project Settings / container env). The committed key is compromised and must be rotated: set a new primary `BYOK_ENCRYPTION_KEY`, move the old key to `BYOK_FALLBACK_ENCRYPTION_KEYS` so existing credentials can be decrypted and re-encrypted, then remove the old key from the fallback list. Production startup now refuses the compromised key as primary.
- The PDF route is not a low-coupling first candidate: it resolves user BYOK credentials, downloads owner-scoped Supabase Storage objects, runs Python/PDF work, and persists correction metadata. Its extraction follows the first pilot after those explicit contracts are designed.
- The Feedback-only runtime can be built with `npm run --workspace=@charan-interiors/backend build:feedback`; its app mounts feedback and health routes only. It still reuses the backend workspace's auth, database, logging, notification, and feedback domain modules. A distinct Vercel project, deployment configuration, production environment, and gateway route are still required before it is an independently deployed service.

## Target service boundaries

These are domain owners, not a mandate to create one project per folder. Separate a capability only when it owns a coherent workflow and an independent deployment, scaling, security, or failure-isolation reason.

| Service / owner          | First responsibility                                                             | Data and trust boundary                                                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend and API gateway | Serve the SPA; preserve public `/api/*` paths; route only verified service paths | No business-table ownership. Forward bearer identity; do not invent user IDs.                                                                                           |
| Feedback API (pilot)     | Feedback submission, discussion, reactions, and status                           | Owns `user_feedbacks` and `feedback_comments`; keeps current rows and response shapes.                                                                                  |
| Document processing      | PDF parsing and chapter extraction/corrections                                   | Owns chapter extraction/correction records; validates user ownership of private storage paths and any BYOK delegation.                                                  |
| Scheduled execution      | Claim and run scheduled tasks; report run state                                  | Owns scheduled-task leases and run lifecycle. Conversation creation must go through an explicit owner boundary before the worker is separated from conversation writes. |
| Chat orchestration       | Provider dispatch, streaming, tools, and response lifecycle                      | Keep credentials, conversation history, artifacts, and sandbox execution with their owners; chat calls their APIs.                                                      |
| Supabase Auth / Storage  | Identity provider and private object storage                                     | Managed products remain dependencies, not bespoke Sara services.                                                                                                        |

**Data rule:** early services may use the same Supabase Postgres project, but each table has one writer owner. A service must not read or write another service's tables directly. Where a service needs foreign data, use a typed API/event. Only create service-specific roles with proven minimum grants; never reuse the broad DB owner credential by default.

**Communication rule:** preserve bearer-token validation at each public service or use an authenticated gateway assertion with a verifiable service credential. Never trust a caller-supplied `userId`. Propagate request IDs and safe trace context. Define timeout, retry, idempotency, and error behavior before adding cross-service calls. Never retry model calls or mutations without idempotency.

## Migration ladder and gates

1. **Establish production truth.** Finish Slice 00; reconcile the scheduler, workers, backups, schema history, and environment ownership.
2. **Prove the deployment/routing pattern with Feedback.** Finish Slice 01 as a separate project in Preview first. It exercises a bounded public API, auth, DB access, rate limits, proxy routing, rollback, and preview pairing without involving chat streaming or provider secrets.
3. **Extract document processing.** Finish Slice 02 after the pilot proves per-project builds, environment separation, bearer propagation, request IDs, and rollback. Separate model credentials and private storage access explicitly before moving parsing.
4. **Make background work an owned service.** Finish Slice 03 only after the live scheduler source is known. Keep existing lease/idempotency behavior and prevent duplicate schedulers.
5. **Decompose chat and credentials cautiously.** Finish Slice 04 only after credential and conversation API boundaries exist and SSE parity, cancellation, tool authorization, and persistence are tested.
6. **Separate database access further when justified.** Finish Slice 05 only with measured scaling/security need, audited table ownership, additive expand/verify/cutover steps, rollback, and a restore test.

For each service extraction, require: contract and auth parity tests; tenant-isolation tests; error/timeout/cancellation tests; separate health/readiness; dashboards or alerts for latency, failures, and dependency saturation; Preview validation using the matching service project; a controlled cutover; evidence of persistent writes; and a one-step rollback. Preserve the old route until the new service proves parity. Do not dual-write.

## Known unknowns

- Which scheduler actually runs in production, whether the Northflank jobs are active, and whether Vercel Cron requests succeed.
- Whether the running backend is connected to the intended Supabase project, and whether the committed BYOK key has been rotated to a fresh primary key with the old key demoted to `BYOK_FALLBACK_ENCRYPTION_KEYS` (production now refuses the compromised key as primary).
- Whether the shared Postgres credential can be replaced with least-privilege service roles without changing the current auth/RLS assumptions.
- The production traffic, latency, resource, and error baseline for each domain. Do not create services solely because folders exist.
- How the existing Vercel project is linked to Git and whether all new monorepo project roots can use its current build/test commands.

## References

- Repository boundaries: `packages/docs/ARCHITECTURE.md`
- Runtime/deployment facts: `vercel.json`, `README.md`, `DEPLOY.md`, `backend/src/app.ts`, `backend/src/index.ts`
- API contract: `packages/docs/api/openapi.yaml`
- Primary Vercel guidance: [independent projects vs shared Services lifecycle](https://vercel.com/kb/guide/structure-your-application), [external rewrites](https://vercel.com/docs/routing/rewrites), [Related Projects](https://vercel.com/docs/monorepos)
- Primary Supabase guidance: [database connection methods and poolers](https://supabase.com/docs/guides/database/connecting-to-postgres), [connection pooling and limits](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits)
