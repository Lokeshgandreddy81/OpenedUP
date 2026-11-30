CREATE TABLE IF NOT EXISTS conversation_checkpoints (
  user_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  covered_through_sequence BIGINT NOT NULL CHECK (covered_through_sequence >= 0),
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, conversation_id)
);

ALTER TABLE conversation_checkpoints ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE conversation_checkpoints FROM anon, authenticated;
GRANT ALL ON TABLE conversation_checkpoints TO service_role;

DROP POLICY IF EXISTS conversation_checkpoints_isolation_policy ON conversation_checkpoints;
CREATE POLICY conversation_checkpoints_isolation_policy ON conversation_checkpoints
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));
