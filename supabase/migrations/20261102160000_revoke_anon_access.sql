-- ==============================================================================
-- POST-LAUNCH MANUAL MIGRATION: REVOKE DIRECT POSTGREST ACCESS
-- ==============================================================================
-- APPLICATION INSTRUCTIONS:
-- 1. Apply MANUALLY AFTER LAUNCH via the Supabase Dashboard SQL Editor or Supabase CLI.
-- 2. VERIFY FIRST that your backend DATABASE_URL connects as the 'postgres' role
--    (which possesses BYPASSRLS / superuser permissions to read and mutate these tables).
--    If the backend connection uses 'anon' or 'authenticated', applying this script
--    will break backend database access.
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
