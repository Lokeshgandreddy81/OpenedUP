-- ==============================================================================
-- POST-LAUNCH MANUAL MIGRATION: REVOKE DIRECT POSTGREST ACCESS
-- ==============================================================================
-- PURPOSE:
-- Defense-in-depth security hardening. Ensures that PostgREST (the public
-- auto-generated REST API on port 443 / rest/v1) cannot read or write any
-- backend application tables directly, even if a client presents a valid
-- anon or authenticated JWT. All application queries must proceed through the
-- trusted backend Express API via DATABASE_URL.
--
-- APPLICATION INSTRUCTIONS (APPLY MANUALLY AFTER LAUNCH ONLY):
-- Method 1: Supabase Dashboard
--   1. Open Supabase Dashboard > Project > SQL Editor.
--   2. Click "New Query", paste the entire contents of this file, and click "Run".
--   3. Confirm the query completes with "Success. No rows returned".
--
-- Method 2: Supabase CLI (if linked)
--   supabase db execute --file supabase/manual/20261102160000_revoke_anon_access.sql
--
-- PREREQUISITE VERIFICATION:
-- 1. Verify that your backend DATABASE_URL connects as the 'postgres' role
--    (which possesses BYPASSRLS / superuser permissions to read and mutate these tables).
--    If the backend connection uses 'anon' or 'authenticated', applying this script
--    will break backend database access.
-- 2. Verify in Supabase Table Editor that all 17 tables are present before applying.
--
-- LIMITATION OF ALTER DEFAULT PRIVILEGES:
-- In PostgreSQL, ALTER DEFAULT PRIVILEGES only applies to future objects created by
-- the role executing this statement (typically 'postgres'). If future tables are created
-- by a different database user (e.g. 'supabase_admin' or a custom service role), they
-- will NOT inherit this revocation. Future schema migrations must ensure any new tables
-- also explicitly execute REVOKE ALL FROM anon, authenticated.
-- ==============================================================================

BEGIN;

-- 1. Revoke all permissions on all 17 application tables from anon and authenticated roles
REVOKE ALL ON TABLE conversations FROM anon, authenticated;
REVOKE ALL ON TABLE chat_messages FROM anon, authenticated;
REVOKE ALL ON TABLE chat_artifacts FROM anon, authenticated;
REVOKE ALL ON TABLE chat_artifact_versions FROM anon, authenticated;
REVOKE ALL ON TABLE provider_credentials FROM anon, authenticated;
REVOKE ALL ON TABLE project_snapshots FROM anon, authenticated;
REVOKE ALL ON TABLE scheduled_tasks FROM anon, authenticated;
REVOKE ALL ON TABLE scheduled_task_runs FROM anon, authenticated;
REVOKE ALL ON TABLE skills FROM anon, authenticated;
REVOKE ALL ON TABLE skill_files FROM anon, authenticated;
REVOKE ALL ON TABLE conversation_skills FROM anon, authenticated;
REVOKE ALL ON TABLE project_skills FROM anon, authenticated;
REVOKE ALL ON TABLE skill_usage FROM anon, authenticated;
REVOKE ALL ON TABLE categories FROM anon, authenticated;
REVOKE ALL ON TABLE skill_categories FROM anon, authenticated;
REVOKE ALL ON TABLE skill_versions FROM anon, authenticated;
REVOKE ALL ON TABLE skill_agents FROM anon, authenticated;

-- 2. Revoke future table default privileges in public schema to prevent accidental PostgREST exposure
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ROUTINES FROM anon, authenticated;

COMMIT;
