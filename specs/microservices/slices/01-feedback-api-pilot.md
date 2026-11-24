# Slice 01 — Feedback API pilot

## Target contract

Feedback can deploy and roll back independently while clients continue using the existing `/api/feedback` contract. This is the first new HTTP microservice because the current feedback router, repository, notification path, and two feedback tables form a bounded context without chat streaming, user BYOK decryption, PDF processing, or cross-domain workflow dependencies.

## Current progress

Shared Zod request/response schemas, frontend response validation, OpenAPI paths, a Feedback-only Express app, a conventional Vercel `src/server.ts` entrypoint, and isolation/readiness tests are complete. The standalone process entrypoint builds with `npm run --workspace=@charan-interiors/backend build:feedback`; the Vercel entrypoint exports only the Feedback app. The service reuses the backend workspace's auth, database, observability, notification, and feedback modules, so this is a deployable app boundary, not yet an independently deployed Vercel project. The separate project should use `backend` as its root and enable inclusion of source files outside that root for shared workspace contracts. Production routing and database ownership have not changed. Complete the production topology baseline before project provisioning and Preview routing.

Notification lifecycle logs now retain correlation ID, category, status, attempt, and error type while omitting feedback text, title, sender/destination contact data, and raw provider response bodies. Delivery and API response behavior are unchanged.

Feedback auth now distinguishes no bearer token (guest policy applies) from a supplied invalid token (401, or 503 when Supabase Auth is unavailable). The service no longer downgrades an expired or invalid signed-in request to guest visibility.

## API seam

- Preserve `GET/POST /api/feedback`, `POST /api/feedback/:id/comments`, `POST /api/feedback/:id/like`, `PATCH /api/feedback/:id/status`, and `DELETE /api/feedback/:id`.
- Make request, response, validation, status/error shapes, identity/admin decisions, rate limits, and notification outcome explicit in `packages/contracts` and OpenAPI before moving routes.
- The service validates Supabase bearer tokens for signed-in operations. Public guest behavior stays public only where the current endpoint allows it. The service derives user/admin identity from verified auth, never from request body or a caller-provided header.
- Add an external rewrite from the existing frontend project to the Feedback project for these paths only. Preserve the browser URL and all other `/api/*` paths. Use Related Projects so Preview routes to the matching service deployment, with a safe failure if that project reference is missing.

## Data and secrets

- Existing `user_feedbacks` and `feedback_comments` rows remain in the current Supabase Postgres project; no table copy or rename.
- Feedback becomes the sole writer of those tables after cutover. The monolith fallback remains during rollout but is disabled by the final route owner switch; never leave two write owners.
- Keep private feedback visibility and admin authorization unchanged. Preserve founder notification behavior and return the same notification status semantics.
- Give the project only variables it requires: Supabase auth config, a least-privileged Postgres connection for feedback tables, and optional notification configuration. Do not add `BYOK_ENCRYPTION_KEY`, provider keys, or a service-role key unless code proves it is required and an approved least-privilege design is reviewed.

## Runnable review surface

The frontend can submit, list, comment on, react to, update, and remove feedback through the existing public paths. A Preview deployment exercises the frontend gateway rewrite and matching Feedback Preview project. The direct Feedback project health endpoint remains private from the product UI where practical; authenticated production API behavior remains through the gateway.

## Verification gate

- Contract tests cover guest and signed-in submissions, user/admin authorization, private/public visibility, comments, reactions, status changes, deletion, rate limits, and notification failure behavior.
- Cross-project Preview proves path, query, body, auth header, request ID, response headers, and error status are preserved.
- Postgres integration proves persisted rows and tenant boundaries; tests use isolated fixtures, never real user rows.
- Readiness fails when Postgres is unavailable or the wrong driver is selected. Logs correlate gateway and service request IDs and redact tokens/feedback content.
- Production cutover is a single route-table change. Rollback restores the existing monolith route; the schema and rows remain untouched.

## Must stay green

The existing UI flows, OpenAPI consumers, anonymous feedback policy, admin-only operations, Postgres persistence, and all current quality gates.

## Implementer discretion

Internal router/module layout and the feedback project name may be chosen to fit repository conventions. Do not change public path names, validation semantics, retention, or visibility policy in this slice.

## Human feedback that changes this slice

Only a changed decision about guest feedback, feedback visibility, or where users see founder notifications changes this contract.
