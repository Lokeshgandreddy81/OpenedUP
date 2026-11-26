# Backend Runtime Evaluation

## Decision

**Runtime selection is deferred.** Keep Vercel serving the frontend and public entry point. The verified Supabase database is in `eu-west-1`; compare a near-database region with an India-user region using measured end-to-end latency before selecting a backend runtime. Do not route production traffic during this evaluation.

The active Supabase project is in `eu-west-1` (Ireland). The Supabase organization reference previously supplied is not the project reference; the active project ID is `dyacrtaynuucwxtzzivk`. The repository name and migration inventory match the project name OpenedUP, but Vercel Production's configured Supabase URL still needs to be compared before any production change. Compare database round-trip and full request latency from candidate regions; Google recommends considering the location of other services used by a Cloud Run job ([Cloud Run job regions](https://docs.cloud.google.com/run/docs/create-jobs)).

## Runtime capabilities to compare

- The extracted service can be packaged as a container and deployed independently while the frontend remains on Vercel.
- Cloud Run offers request-driven autoscaling and configurable minimum instances; the default can scale to zero, while minimum instances trade added idle cost for lower cold-start exposure ([minimum instances](https://docs.cloud.google.com/run/docs/configuring/min-instances)). Treat Mumbai as an option only if end-to-end measurements justify its additional distance from the database.
- It supports request timeouts and traffic splitting, which can support a gradual canary and rollback path ([service configuration](https://docs.cloud.google.com/run/docs/configuring)).
- It has an India region, Mumbai (`asia-south1`) ([available regions](https://docs.cloud.google.com/run/docs/locations)).
- Request-based billing charges compute while instances handle requests, with separate costs for configured warm capacity; exact cost depends on region, CPU, memory, concurrency, traffic, and other Google Cloud services ([Cloud Run pricing](https://cloud.google.com/run/pricing)). No monthly estimate is credible until those inputs are measured.

## Alternatives considered

| Runtime          | Assessment for this product                                                                                                                                                                                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google Cloud Run | Candidate for evaluation, not selected. Compare Cloud Run regions near the EU database and Mumbai against latency from India users, deployment operations, identity/secrets, logging/traces, networking, and cost.                                                                                                                 |
| Fly.io           | Viable alternative; Fly lists Mumbai (`bom`) among its regions ([regions](https://fly.io/docs/reference/regions/)). Evaluate operational ownership, database connectivity, deployment rollback, and cost against Cloud Run if Google Cloud setup is a poor fit.                                                                    |
| Render           | Simple service operations, but its documented region list currently has Singapore as its nearest listed Asia region, so it may add database network latency if the Supabase project is in India ([regions](https://render.com/docs/regions)). Reconsider if measured latency and operational simplicity outweigh region proximity. |
| Kubernetes       | Not justified for the first extracted service. Revisit only when measured service count, orchestration, or platform requirements need it.                                                                                                                                                                                          |

## Pilot launch gates

1. Use the confirmed Supabase region (`eu-west-1`) and measure connection and query latency from each candidate runtime region. Keep connection secrets in the runtime secret manager; never put them in source, build arguments, or logs.
2. Build the Artifacts service as a standalone image without monolith database bootstrap or unrelated secrets. Its data access must use only its owned schema and a least-privilege role.
3. Add a repeatable deployment definition, startup/readiness checks, structured redacted logs, request correlation, bounded database timeouts, and a tested rollback.
4. Deploy to an isolated environment, then test auth, persistence, version history, restart behavior, and failure behavior against isolated Postgres. Do not route production traffic in this step.
5. Record baseline and candidate p50/p95 latency, error rate, cold starts, resource use, and projected cost under representative load. Select minimum instances only from observed latency and cost needs.
6. Route a small canary only after backup/restore, row integrity, ownership/grant, and rollback evidence is approved. Keep the current monolith as owner until that gate passes.

## Current status

- The repository has a local Artifacts rehearsal app, fixture-only auth/database setup, and an independently bundled rehearsal command. Its build now fails if monolith database bootstrap or credential startup modules enter the bundle. It is not a deployable production service yet.
- The rehearsal now injects an isolated SQLite fixture adapter; its built bundle excludes chat schema, credential schema, and BYOK startup checks. It remains a local rehearsal, not a deployable production service.
- A 24-hour aggregate scan found no log attributes containing `chat_artifact` or artifact-related error patterns; that is not proof that no writes occurred. Supabase advisors report a multiple-permissive-SELECT-policy warning for `chat_artifacts`; do not change it until security semantics are reviewed. The read-only audit query is at `supabase/manual/audit_artifacts_service_readiness.sql`. Live review found both Artifacts tables exist with zero rows and RLS enabled; policies provide owner writes and owner/shared reads. `anon` and `authenticated` have no direct table grants; the Supabase SQL tool role `postgres` and `service_role` have table privileges, but Vercel's runtime role is unknown. The live migration ledger has eight entries that do not align with local migration filenames. The project reference is `dyacrtaynuucwxtzzivk`; Vercel project lookup was denied with 403 for team scope `sara-80db`, so Production URL verification remains blocked. No production schema or runtime changes were made in this slice.
- Production routing, deployment, and provider selection remain gated until all pilot gates pass.
