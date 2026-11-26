# Supabase Migration Drift Snapshot

**Read-only snapshot:** 2026-11-24. **Project:** `OpenedUP`, ref `dyacrtaynuucwxtzzivk`, region `eu-west-1`. The supplied `oaxekunsmelexpcgjaia` is the organization ID. Production URL identity is not yet verified against Vercel.

## Findings

- Supabase reports eight migration-history entries; the repository has eleven files under `supabase/migrations/`.
- Two live entries have a matching repository filename suffix but a different recorded version: `enforce_strict_multi_tenant_rls_and_revoke` and `optimize_foreign_key_indexes`.
- Six live entries have no matching migration file in this checkout. Nine repository migration files have no exact live history entry.
- Despite the history mismatch, the inspected live schema contains the expected Artifacts tables and other tables created by the repository's initial schema and later migrations. The mismatch is history drift, not proof that those schema changes are missing.
- `chat_artifacts` and `chat_artifact_versions` both exist, have zero rows, and have RLS enabled. The live policies match owner-only writes and versions, plus owner/shared artifact reads.
- No production migration, reconciliation, data move, or policy change was made.

## Live history returned by Supabase

| Recorded version | Migration name                                              | Repository match                                                                |
| ---------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `20261110152518` | `20261110213000_enforce_strict_multi_tenant_rls_and_revoke` | Same filename stem; recorded version differs from filename timestamp.           |
| `20261110152525` | `20261110213100_revoke_default_privileges`                  | No matching file.                                                               |
| `20261110152534` | `20261110213200_core_tables_rls_policies`                   | No matching file.                                                               |
| `20261110152548` | `20261110213300_skills_and_feedback_rls_policies`           | No matching file.                                                               |
| `20261110152552` | `optimize_foreign_key_indexes`                              | Same logical filename suffix; recorded version differs from filename timestamp. |
| `20261110152805` | `20261110214100_alter_conversations_policy`                 | No matching file.                                                               |
| `20261110171718` | `20261110214200_optimize_initplan_batch1`                   | No matching file.                                                               |
| `20261110194532` | `20261110214300_optimize_initplan_batch2`                   | No matching file.                                                               |

## Repository migrations without an exact ledger entry

- `20261028000000_openedup_app_schema.sql`
- `20261029000000_skill_storage_bucket.sql`
- `20261029111100_widen_timestamp_columns.sql`
- `20261030000000_project_snapshot_uploads.sql`
- `20261030130000_scope_project_skills_by_owner.sql`
- `20261102180000_user_feedbacks.sql`
- `20261102190000_feedback_visibility.sql`
- `20261111171500_optimize_covering_indexes_and_tenant_filters.sql`
- `20261123000000_chapter_extractions_and_corrections.sql`

The first two logical matches above are already counted against the eleven repository files, leaving nine files without an exact history entry.

## Safe reconciliation path

1. Verify Vercel Production's `VITE_SUPABASE_URL` matches `https://dyacrtaynuucwxtzzivk.supabase.co` and identify the backend database role without revealing the URL password.
2. Compare each live table, index, constraint, RLS policy, grant, and storage bucket with repository migration effects. A present table or column does not establish which migration created it.
3. Preserve a database backup and a repository copy of every existing migration before changing local migration history.
4. Reconcile history only through a reviewed baseline or explicit migration repair plan. Do not replay unmatched files or rename ledger entries against production just to make `supabase migration list` look aligned.
5. For Artifacts service ownership, first decide whether the service will exclusively own the existing empty tables or use a new schema. Then design least-privilege grants and rollback around that decision. No new Artifacts schema migration is justified by the current audit alone.

## Remaining verification gaps

- Vercel team scope `sara-80db` denied project lookup with HTTP 403; the configured production Supabase URL and runtime database role remain unknown.
- The Supabase SQL tool session ran as `postgres`; its grants do not prove which role the deployed backend uses.
- Project-scoped logs for the last 24 hours had no `chat_artifact` strings or artifact-error-pattern matches. This is not proof that no application writes occurred.
- Supabase reported an advisory for multiple permissive SELECT policies on `chat_artifacts`. Leave policies unchanged until security behavior is tested and an exact replacement is reviewed.
