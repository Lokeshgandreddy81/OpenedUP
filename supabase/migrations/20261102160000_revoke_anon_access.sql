-- Defense-in-depth: Revoke all direct table access from PostgREST roles (anon, authenticated).
-- All application data access is mediated through the trusted backend API (Express service role connection).
-- The browser frontend only uses Supabase Auth and Supabase Storage directly.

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
