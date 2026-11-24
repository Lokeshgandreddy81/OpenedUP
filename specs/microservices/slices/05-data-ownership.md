# Slice 05 — Service-owned data boundaries

## Contract unlocked

Each service has enforceable least-privilege access to its own data and a tested backup/restore path. This is a later maturity step, not a prerequisite for the first HTTP extraction.

## Sequence

1. Inventory every query and writer by table, authenticated owner, RLS policy, and transaction boundary.
2. Choose per-service Postgres roles/schemas only after proving the current direct-connection/RLS behavior and pooler-compatible request identity.
3. Use additive expand, backfill, compare, cutover, and retirement phases. Verify counts, checksums, owner isolation, and representative values.
4. Update backups, restore drills, connection limits, migration ownership, and service runbooks before revoking old access.

## Guardrails

No dual writers. No cross-service SQL. No destructive DDL or row deletion without exact impact, verified backup, and a restore rehearsal. Keep Supabase Postgres as the authority until a measured requirement justifies a database-per-service move.

## Verification gate

Every moved table has one writer, exact row-level reconciliation, tenant-isolation tests, a reviewed migration plan, and tested rollback/restore. No secret values appear in logs or reports.

## Implementer discretion

Use a schema or separate database per service based on measured load, compliance, and operational cost. The initial feedback/documents services may share one Postgres project during the strangler period.

## Human feedback that changes this slice

Any requirement to move regions, retention, or regulatory boundaries changes the ownership and backup design.
