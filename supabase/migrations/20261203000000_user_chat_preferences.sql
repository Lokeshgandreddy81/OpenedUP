CREATE TABLE IF NOT EXISTS user_chat_preferences (
  user_id TEXT PRIMARY KEY,
  custom_instructions TEXT NOT NULL DEFAULT '',
  updated_at BIGINT NOT NULL
);

ALTER TABLE user_chat_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE user_chat_preferences FROM anon, authenticated;
GRANT ALL ON TABLE user_chat_preferences TO service_role;

DROP POLICY IF EXISTS user_chat_preferences_isolation_policy ON user_chat_preferences;
CREATE POLICY user_chat_preferences_isolation_policy ON user_chat_preferences
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));
