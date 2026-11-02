-- Read-only inventory of application tables, their RLS status, and storage buckets.

SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

SELECT
  id,
  name,
  public
FROM storage.buckets
ORDER BY id;
