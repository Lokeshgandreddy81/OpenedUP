# Slice 01: Domain Ownership Map

## Contract unlocked

The team can name the current owner of each route family, table set, secret, storage path, and background job, and can identify every cross-domain read/write that blocks extraction. This is a read-only architecture artifact; it changes no production behavior or data.

## API and ownership seam

Produce an inventory under `specs/microservices/` from the code and repository migrations. For each bounded context record:

- public route prefixes and current Express mount;
- runtime entry points, scheduled/continuous workers, and external calls;
- tables read and written, query/transaction call sites, and data that crosses contexts;
- auth principal assumptions, RLS behavior, and security-sensitive secrets by _name only_;
- Supabase Storage buckets/paths used;
- consumers that must move with the domain to preserve an atomic business operation.

Use migration SQL and repository code as evidence. Mark uncertain ownership as unknown; do not infer ownership merely from a table name or folder. Do not inspect, print, or copy live secret values. Do not apply migrations or modify production settings.

## Human-visible result

The human can review one ownership matrix and a dependency graph that distinguish current process modules from actual candidate service boundaries. A candidate may be selected only after it has one coherent data owner and a plausible independent failure/scale need.

## Verification

- Verify every listed route against `backend/src/app.ts` and its router.
- Verify every listed table against repository SQL and `supabase/migrations/`.
- Verify every worker against `backend/src/index.ts`, cron routes, and worker entry points.
- Run repository typecheck, tests, and build if code is changed; this slice should require no code changes.
- Keep the repository's existing modified and untracked files untouched.

## Decisions delegated

Only naming and diagram layout are delegated. Table and route claims require a path/query reference; unverified claims stay marked unknown. Extraction candidate and runtime provider remain deferred until the inventory is reviewed.

## Must stay true

- Current production data, public APIs, Supabase Auth, Supabase Storage, and BYOK decryption remain intact.
- No migration, dual write, data copy, deploy, secret change, or external notification is part of this slice.
- One current owner is named for each write path; ambiguity is recorded as a blocker rather than papered over.

## Feedback that changes this slice

The user may add an explicit domain, compliance, residency, or uptime requirement; record it in the architecture README and update every affected slice before implementation.
