-- ==============================================================================
-- ADDITIVE MIGRATION: ENFORCE UNIQUE VERSION PER USER/DOCUMENT/PIPELINE
-- ==============================================================================
-- 1. Remove any historical duplicate version rows per (user_id, document_hash,
--    pipeline_version, version), keeping the newest row by created_at (then id).
DELETE FROM chapter_corrections AS older
USING chapter_corrections AS newer
WHERE older.user_id = newer.user_id
  AND older.document_hash = newer.document_hash
  AND older.pipeline_version = newer.pipeline_version
  AND older.version = newer.version
  AND (
    older.created_at < newer.created_at
    OR (older.created_at = newer.created_at AND older.id < newer.id)
  );

-- 2. Add the unique constraint idempotently.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'uq_chapter_corrections_user_doc_version'
  ) THEN
    ALTER TABLE chapter_corrections
      ADD CONSTRAINT uq_chapter_corrections_user_doc_version
      UNIQUE (user_id, document_hash, pipeline_version, version);
  END IF;
END $$;

-- ==============================================================================
-- -- DOWN (Reversible Rollback Procedure)
-- ==============================================================================
-- ALTER TABLE chapter_corrections
--   DROP CONSTRAINT IF EXISTS uq_chapter_corrections_user_doc_version;
-- ==============================================================================
