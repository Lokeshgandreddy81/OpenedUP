# Slice 02 — Document processing service

## Contract unlocked

PDF/chapter processing can scale and fail independently from chat and the main API while the existing parse/correction endpoints and storage lifecycle remain stable.

## Boundary

Start with `/api/parse-pdf-chapters` and `/api/chapter-corrections`. Keep receipt analytics and duplicate checks in their existing owner until separately justified. The current parsing route resolves user BYOK credentials, reads owner-scoped Supabase Storage, calls Python/PDF tooling, and may persist chapter run/correction rows; all four dependencies need explicit contracts before extraction.

## Required contracts

- Define parsing input/output, model/provider error semantics, timeout/cancellation, upload cleanup, extraction-run idempotency, and correction CRUD in `packages/contracts` and OpenAPI.
- Choose one secure credential flow: a narrowly scoped credential API call, an encrypted short-lived credential assertion, or an approved provider proxy. Do not copy the BYOK encryption key to the document service as a shortcut.
- Pass storage references and verified owner identity, not raw filesystem paths or untrusted user IDs. Preserve existing private bucket permissions and cleanup rules.
- Keep the existing Postgres tables and rows; document service is the sole writer of chapter extraction/correction records after cutover. No destructive migration.

## Verification gate

Use representative non-sensitive fixtures to compare parsing results, ordering, confidence, errors, and persistence. Check large PDFs, timeouts, cancellation, provider failure, storage failure, owner isolation, duplicate requests, and restart recovery. Verify service readiness includes Python/runtime availability and Postgres/storage dependencies it actually uses. Preview and rollback through the same gateway route.

## Implementer discretion

Choose synchronous proxy or durable queued execution only after measuring current request duration and Vercel runtime limits. Do not change the user's visible synchronous flow in the first extraction.

## Human feedback that changes this slice

A requirement for asynchronous progress UI or a change in accepted document formats changes the API contract and must be surfaced before implementation.
