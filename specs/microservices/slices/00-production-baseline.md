# Slice 00 — Production topology and ownership baseline

## Contract unlocked

An evidence-backed map of what is deployed, which process owns each background workload, which database/storage project is active, and which routes/tables/credentials each existing runtime uses. This slice changes no production settings and no data.

## API seam and ownership

Inventory the current Vercel project/services, domain routes, environment-variable **names and targets only**, Supabase project, migration history, and non-Vercel worker providers. Do not print secret values. Record the one actual production scheduler for each task type and identify any duplicate schedules.

## Work and evidence

- Confirm `/api/health` reports Postgres and `/api/readyz` is ready on the current production deployment.
- In the Vercel dashboard, capture the active project, Production commit, service map, cron definitions, and recent `/api/cron/*` status/log counts.
- Verify Northflank job existence, command, schedule, image commit, environment-variable names, and latest run status if access is available. If not, record this as an external blocker and keep the previous behavior untouched.
- Reconcile `README.md`'s Northflank description with `DEPLOY.md`/`vercel.json` Vercel Cron configuration.
- Confirm the removed Dockerfile credential defaults are supplied by Vercel Production variables (without displaying values), and confirm the active Supabase project reference. The committed BYOK key is compromised: verify it has been rotated to a new primary key with the old key demoted to `BYOK_FALLBACK_ENCRYPTION_KEYS` for decryption-only during migration.
- Record migration names and required table ownership without applying migrations. Verify backups/restore capability for the existing Postgres database.
- Write a service inventory: public routes, database tables, storage buckets, auth policy, sensitive variable names, and runtime owner.

## Verification gate

Every runtime owner and schedule has one source-of-truth artifact and an observed status. No secret values appear in notes. Current Postgres health, readiness, and representative user data remain unchanged. No scheduler is disabled or duplicated as part of this audit.

## Implementer discretion

Choose a compact table format and use read-only dashboard queries. Keep identifiers limited to project/service names and non-secret IDs needed for operation.

## Human feedback that changes this slice

Only a correction to the intended production project, worker provider, data-retention rule, or approved environment access changes the inventory scope.
