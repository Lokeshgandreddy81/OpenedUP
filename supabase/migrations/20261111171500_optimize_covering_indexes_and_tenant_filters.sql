-- Optimize Covering Indexes & Tenant Filtering Performance
--
-- 1. scheduled_task_runs(task_id): Covers the foreign key on DELETE CASCADE from scheduled_tasks
-- 2. skill_usage(user_id, timestamp DESC): Accelerates multi-tenant RLS checks and user analytics
-- 3. chat_messages(user_id, conversation_id, sequence ASC): Compound covering index for user + conversation message queries

CREATE INDEX IF NOT EXISTS idx_scheduled_task_runs_task_id
  ON scheduled_task_runs(task_id);

CREATE INDEX IF NOT EXISTS idx_skill_usage_user_id
  ON skill_usage(user_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_chat_messages_user_conv_seq
  ON chat_messages(user_id, conversation_id, sequence ASC);
