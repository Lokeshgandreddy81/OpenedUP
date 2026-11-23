-- ==============================================================================
-- ADDITIVE MIGRATION: CHAPTER EXTRACTION RUNS & USER CORRECTIONS STORE
-- ==============================================================================
-- 1. chapter_extraction_runs: Persists pipeline run telemetry & metadata.
--    Does NOT store raw document text.
-- 2. chapter_corrections: Stores versioned, idempotent human corrections.
--    Does NOT store raw document text (metadata and boundaries only).
-- 3. Strict Multi-Tenant Row Level Security (RLS) policies matching repo convention.
-- 4. Revoke direct anon/authenticated PostgREST access.
-- 5. Reversible rollback (DOWN) section provided at bottom.
-- ==============================================================================

-- 1. Chapter Extraction Runs
CREATE TABLE IF NOT EXISTS chapter_extraction_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  document_hash TEXT NOT NULL,
  pipeline_version TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0.0',
  status TEXT NOT NULL CHECK(status IN ('auto_accepted', 'needs_review', 'no_structure', 'failed')),
  confidence NUMERIC NOT NULL,
  uncertain_boundaries JSONB NOT NULL DEFAULT '[]',
  flags JSONB NOT NULL DEFAULT '[]',
  signals_used JSONB NOT NULL DEFAULT '[]',
  timings JSONB NOT NULL DEFAULT '{}',
  llm_usage JSONB,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chapter_extraction_runs_user_created
  ON chapter_extraction_runs(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_chapter_extraction_runs_doc_pipeline
  ON chapter_extraction_runs(document_hash, pipeline_version);

-- 2. Chapter Corrections Store
CREATE TABLE IF NOT EXISTS chapter_corrections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  document_hash TEXT NOT NULL,
  pipeline_version TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
  idempotency_key TEXT NOT NULL,
  was_auto_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  machine_output JSONB NOT NULL DEFAULT '{}',
  user_output JSONB NOT NULL DEFAULT '{}',
  created_at BIGINT NOT NULL,
  CONSTRAINT uq_chapter_corrections_user_idempotency UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_chapter_corrections_user_created
  ON chapter_corrections(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_chapter_corrections_doc_version
  ON chapter_corrections(document_hash, version DESC);

-- 3. Row Level Security & Access Control
ALTER TABLE chapter_extraction_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapter_corrections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chapter_extraction_runs_isolation_policy ON chapter_extraction_runs;
CREATE POLICY chapter_extraction_runs_isolation_policy ON chapter_extraction_runs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

DROP POLICY IF EXISTS chapter_corrections_isolation_policy ON chapter_corrections;
CREATE POLICY chapter_corrections_isolation_policy ON chapter_corrections
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Revoke direct anon and authenticated grants per security posture
REVOKE ALL ON TABLE chapter_extraction_runs FROM anon, authenticated;
REVOKE ALL ON TABLE chapter_corrections FROM anon, authenticated;

-- ==============================================================================
-- -- DOWN (Reversible Rollback Procedure)
-- ==============================================================================
-- DROP POLICY IF EXISTS chapter_corrections_isolation_policy ON chapter_corrections;
-- DROP POLICY IF EXISTS chapter_extraction_runs_isolation_policy ON chapter_extraction_runs;
-- DROP TABLE IF EXISTS chapter_corrections;
-- DROP TABLE IF EXISTS chapter_extraction_runs;
-- ==============================================================================
