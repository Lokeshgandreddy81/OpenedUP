-- Read-only evidence collection for the Artifacts service ownership review.
-- Open only after confirming the Supabase project reference in the Dashboard.
-- This script does not create, alter, or delete database objects or rows.

BEGIN TRANSACTION READ ONLY;

-- 1. Connection context: compare current_user with the intended backend DB role.
SELECT current_database() AS database_name, current_user AS connected_role;

-- 2. Actual table columns and nullability.
SELECT to_regclass('public.chat_artifacts') AS artifacts_table,
       to_regclass('public.chat_artifact_versions') AS artifact_versions_table;

SELECT table_name, ordinal_position, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('chat_artifacts', 'chat_artifact_versions')
ORDER BY table_name, ordinal_position;

-- 3. Constraints and indexes used by the current repository queries.
SELECT t.relname AS table_name,
       c.conname AS constraint_name,
       c.contype AS constraint_type,
       c.convalidated AS is_validated,
       pg_get_constraintdef(c.oid) AS definition
FROM pg_constraint AS c
JOIN pg_class AS t ON t.oid = c.conrelid
JOIN pg_namespace AS n ON n.oid = t.relnamespace
WHERE n.nspname = 'public'
  AND t.relname IN ('chat_artifacts', 'chat_artifact_versions')
ORDER BY t.relname, c.contype, c.conname;

SELECT t.relname AS table_name, owner_role.rolname AS owner_role
FROM pg_class AS t
JOIN pg_namespace AS n ON n.oid = t.relnamespace
JOIN pg_roles AS owner_role ON owner_role.oid = t.relowner
WHERE n.nspname = 'public'
  AND t.relname IN ('chat_artifacts', 'chat_artifact_versions')
ORDER BY t.relname;

SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('chat_artifacts', 'chat_artifact_versions')
ORDER BY tablename, indexname;

-- 4. RLS flags and policies. Check that policies match the application's shared-read rules.
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS rls_forced
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('chat_artifacts', 'chat_artifact_versions')
ORDER BY c.relname;

SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('chat_artifacts', 'chat_artifact_versions')
ORDER BY tablename, policyname;

-- 5. Current grants. Do not infer that service_role is the app's database role;
-- compare this output with current_user and the Vercel DATABASE_URL role metadata.
SELECT grantee, table_name, privilege_type, is_grantable
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('chat_artifacts', 'chat_artifact_versions')
ORDER BY table_name, grantee, privilege_type;

SELECT role_name,
       has_schema_privilege(role_name, 'public', 'USAGE') AS public_schema_usage,
       has_schema_privilege(role_name, 'public', 'CREATE') AS public_schema_create
FROM unnest(ARRAY[current_user, 'anon', 'authenticated', 'service_role']) AS roles(role_name)
ORDER BY role_name;

SELECT rolname AS role_name, rolcanlogin, rolsuper, rolbypassrls, rolinherit
FROM pg_roles
WHERE rolname IN (current_user, 'anon', 'authenticated', 'service_role')
ORDER BY rolname;

SELECT parent_role.rolname AS granted_role,
       member_role.rolname AS member_role,
       grantor_role.rolname AS grantor_role,
       membership.admin_option
FROM pg_auth_members AS membership
JOIN pg_roles AS parent_role ON parent_role.oid = membership.roleid
JOIN pg_roles AS member_role ON member_role.oid = membership.member
JOIN pg_roles AS grantor_role ON grantor_role.oid = membership.grantor
WHERE parent_role.rolname IN ('anon', 'authenticated', 'service_role')
   OR member_role.rolname IN (current_user, 'anon', 'authenticated', 'service_role')
ORDER BY parent_role.rolname, member_role.rolname;

SELECT owner_role.rolname AS object_creator,
       namespace.nspname AS schema_name,
       default_acl.defaclobjtype AS object_type,
       CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE granted_role.rolname END AS grantee,
       acl.privilege_type,
       acl.is_grantable
FROM pg_default_acl AS default_acl
JOIN pg_roles AS owner_role ON owner_role.oid = default_acl.defaclrole
JOIN pg_namespace AS namespace ON namespace.oid = default_acl.defaclnamespace
CROSS JOIN LATERAL aclexplode(default_acl.defaclacl) AS acl
LEFT JOIN pg_roles AS granted_role ON granted_role.oid = acl.grantee
WHERE namespace.nspname = 'public'
ORDER BY owner_role.rolname, default_acl.defaclobjtype, acl.grantee, acl.privilege_type;

-- 6. Preservation baseline: counts and timestamps only; no row contents or user IDs.
-- This is an inventory baseline, not proof that a future copy is complete.
DO $audit$
DECLARE
  artifacts_count bigint;
  artifacts_latest text;
  versions_count bigint;
  versions_latest text;
BEGIN
  IF to_regclass('public.chat_artifacts') IS NULL
     OR to_regclass('public.chat_artifact_versions') IS NULL THEN
    RAISE NOTICE 'Skipping exact row counts because one or both Artifacts tables are missing.';
    RETURN;
  END IF;

  EXECUTE 'SELECT count(*), max(updated_at)::text FROM public.chat_artifacts'
    INTO artifacts_count, artifacts_latest;
  EXECUTE 'SELECT count(*), max(created_at)::text FROM public.chat_artifact_versions'
    INTO versions_count, versions_latest;
  RAISE NOTICE 'chat_artifacts rows=%, newest_updated_at=%', artifacts_count, artifacts_latest;
  RAISE NOTICE 'chat_artifact_versions rows=%, newest_created_at=%', versions_count, versions_latest;
END
$audit$;

-- 7. Migration history used by Supabase CLI. Confirm this relation exists before
-- running this section if the project uses a customized migration-history schema.
DO $history$
DECLARE
  history_table regclass := to_regclass('supabase_migrations.schema_migrations');
  migration record;
BEGIN
  IF history_table IS NULL THEN
    RAISE NOTICE 'Supabase CLI migration history relation not found at supabase_migrations.schema_migrations.';
    RETURN;
  END IF;

  FOR migration IN EXECUTE format('SELECT version, name FROM %s ORDER BY version', history_table)
  LOOP
    RAISE NOTICE 'migration version=%, name=%', migration.version, migration.name;
  END LOOP;
END
$history$;

COMMIT;
