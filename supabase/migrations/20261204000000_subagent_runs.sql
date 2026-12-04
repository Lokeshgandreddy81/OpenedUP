CREATE TABLE IF NOT EXISTS subagent_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  parent_run_id TEXT,
  parent_agent_id TEXT,
  role TEXT NOT NULL,
  type_name TEXT NOT NULL DEFAULT 'specialist',
  objective TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN ('queued', 'running', 'idle', 'completed', 'failed', 'cancelled', 'timed_out', 'aborted', 'closed', 'released')),
  cancel_requested INTEGER NOT NULL DEFAULT 0,
  tool_events_json TEXT NOT NULL DEFAULT '[]',
  messages_json TEXT NOT NULL DEFAULT '[]',
  summary TEXT,
  error TEXT,
  started_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  finished_at BIGINT
);

CREATE INDEX IF NOT EXISTS idx_subagent_runs_user_conv_updated
  ON subagent_runs(user_id, conversation_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_subagent_runs_user_parent_updated
  ON subagent_runs(user_id, parent_run_id, updated_at DESC);

ALTER TABLE subagent_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE subagent_runs FROM anon, authenticated;
GRANT ALL ON TABLE subagent_runs TO service_role;

DROP POLICY IF EXISTS subagent_runs_isolation_policy ON subagent_runs;
CREATE POLICY subagent_runs_isolation_policy ON subagent_runs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));
