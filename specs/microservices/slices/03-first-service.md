# Slice 03: First Service

## Contract unlocked

One workload is independently runnable and deployable behind a versioned contract, with exclusive ownership of its writes and an explicit user authorization model.

## Selection gate

Choose only after Slices 01–02 identify a context with low cross-domain coupling and a real operational reason to scale, release, or fail independently. Compare at least two candidates on data ownership, request volume/latency, failure isolation, secrets, external dependencies, and extraction/rollback cost. Do not assume a candidate in advance.

## Candidate assessment (repository evidence, 2026-11-24)

| Candidate                | Data ownership and coupling                                                                                                                              | External dependencies / secrets                                                                                              | Failure and extraction risk                                                                                                                                                                    | Assessment                                                                           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **Artifacts API**        | `chat_artifacts` and `chat_artifact_versions`; controller/repository stay inside Artifacts and use shared contracts. No cross-domain imports were found. | Shared Postgres and verified user identity only; no provider API, credential vault, or object-storage calls.                 | Preserve public sharing, owner-scoped writes/history, 50-version transaction behavior, and import idempotency. Existing rows can remain in the same Postgres tables while ownership transfers. | **Recommended first canary candidate.** Lowest coupling and fewest external effects. |
| Feedback API             | `user_feedbacks` and `feedback_comments`; self-contained routes/repository.                                                                              | Sends feedback content to Resend or a webhook; uses `RESEND_API_KEY`, `FEEDBACK_WEBHOOK_URL`, and `FEEDBACK_ADMIN_USER_IDS`. | Contains user-submitted personal content. Resend is idempotent by feedback ID; webhook delivery is not. Keep notification failures from changing persistence responses.                        | Good boundary, but more secret and privacy handling than Artifacts.                  |
| Scheduled task worker    | Scheduled task/run tables plus conversation updates.                                                                                                     | Calls Chat generation and Credentials vault; must retain `BYOK_ENCRYPTION_KEY` access and provider settings.                 | Lease/recovery behavior is tested, but it coordinates with Conversations and can create user-visible messages.                                                                                 | Not the first extraction; high cross-domain and secret coupling.                     |
| Abandoned upload cleanup | Storage objects across four buckets; reads conversation metadata to preserve referenced paths.                                                           | Supabase Storage admin access.                                                                                               | Deletes data and overlaps with a cron route. Requires cross-process coordination and race protection before a split.                                                                           | Not the first extraction; destructive side effects and cross-domain references.      |

**Decision:** use Artifacts as the first service candidate for an isolated local run and canary rehearsal. This is a boundary choice, not approval to route production traffic. Repository inspection found no service-level request-rate, latency, or failure-isolation measurements, so the operational reason to route traffic remains unproven. Keep all existing rows in place and use the same Supabase Postgres database during the first rehearsal; enforce exclusive table ownership with a scoped database role before production routing. The runtime provider and canary threshold remain undecided until measured requirements exist.

### Artifacts behavior to preserve

- Shared artifacts are currently visible to all users; all mutations and version history are owner-scoped.
- Updates retain the current 50-version cap within a transaction.
- Imports are idempotent by `(user_id, legacy_id)`; ordinary create/update requests do not currently have idempotency keys.
- Reuse the current API contracts and preserve existing artifact and version rows. No data copy is required for a same-database canary.

### First rehearsal gates

- Run the service locally against an isolated database fixture and verify route parity, ownership, shared visibility, version retention, and import idempotency.
- Verify the service validates Supabase JWT identity itself, uses a database role limited to artifact tables, and has independent health/readiness.
- Capture monolith baseline traffic/latency/error rates before selecting a canary percentage or timeout.
- Do not enable a production route until a rollback path is tested and the table owner switch is exclusive.

### Local fixture rehearsal status (2026-11-24)

- Added `backend/src/services/artifacts/app.ts`, an isolated Express app with only `/healthz`, `/readyz`, and the version-compatible `/api/artifacts` router. It uses the existing Supabase token verifier and does not import the monolith app/bootstrap.
- Added `backend/src/services/artifacts/fixtureDatabase.ts`, which creates only the two artifact tables and their indexes in a new SQLite database and refuses to open an existing file. The runner refuses Vercel, `NODE_ENV=production`, and any configured `DATABASE_URL`.
- Added `backend/src/services/artifacts/app.test.ts`, which exercises auth rejection, owner writes, shared reads, version history, and import idempotency over HTTP with deterministic fixture identities.
- Local health/readiness explicitly reports `storageDriver: sqlite` and `durableStorage: false`; it is a behavior rehearsal, not production readiness.
- Remaining before a real service extraction: service-owned Postgres migration/grants, dedicated runtime/provider choice, measured traffic/reliability need, production canary/rollback, and exclusive table write ownership.

Run the local-only entry after building, with a disposable path and Supabase public auth configuration available:

```sh
ARTIFACTS_REHEARSAL_DB_PATH=/tmp/artifacts-rehearsal.sqlite \
ARTIFACTS_PORT=4317 \
SUPABASE_URL=<project-url> \
SUPABASE_PUBLISHABLE_KEY=<publishable-key> \
npm run --workspace=@charan-interiors/backend start:artifacts:rehearsal
```

Never set `DATABASE_URL` for this rehearsal. Use the user's normal signed-in bearer token when exercising API requests; the service does not trust caller-supplied user IDs.

## API seam and ownership

Expose a versioned HTTP contract in `packages/contracts` or a service-owned contract package. The service authenticates the calling workload, independently validates end-user identity/authorization, validates inputs, owns its tables and secrets, and has an independent build/start/health probe. Keep the public client API stable through a gateway adapter during rollout.

Use the selected dedicated backend runtime while Vercel continues to host the frontend and route traffic. The specific provider is chosen only after runtime constraints and cost are reviewed. Start read-only or with a narrowly scoped write set if the context permits; no cross-service transaction is assumed.

## Human-visible result

An isolated local service can be started and exercised using deterministic fixtures, then reached through a canary route without changing the default production path.

## Verification

- Consumer/provider contract tests and domain authorization tests pass.
- Service health/readiness, timeout behavior, logs, and trace/request IDs are visible.
- Canary compares error rate and latency with the monolith and has a tested rollback.
- For data movement, a backup restore, row/integrity comparison, and rollback are verified before routing writes.
- No credential values, encryption keys, database passwords, tokens, or user message bodies appear in logs.

## Decisions delegated

Provider selection, service sizing, and request timeout values are decided from measured requirements in the candidate's own implementation slice. Data ownership and auth guarantees are fixed by this contract.
