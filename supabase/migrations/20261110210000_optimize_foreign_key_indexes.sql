-- Optimize Foreign Key Covering Indexes & High-Volume Filter Index
--
-- Remediation for Supabase Database Linter performance findings:
-- 1. chat_artifact_versions(artifact_id) -> covers chat_artifact_versions_artifact_id_fkey
-- 2. conversation_skills(skill_id) -> covers conversation_skills_skill_id_fkey
-- 3. project_skills(skill_id) -> covers project_skills_skill_id_fkey
-- 4. scheduled_task_runs(conversation_id) -> covers scheduled_task_runs_conversation_id_fkey
-- 5. scheduled_tasks(conversation_id) -> covers scheduled_tasks_conversation_id_fkey
-- 6. skill_categories(category_id) -> covers skill_categories_category_id_fkey
--
-- Query optimization:
-- 7. user_feedbacks(visibility, created_at DESC) -> accelerates public feedback listing and sorting

CREATE INDEX IF NOT EXISTS idx_chat_artifact_versions_artifact_id
  ON chat_artifact_versions(artifact_id);

CREATE INDEX IF NOT EXISTS idx_conversation_skills_skill_id
  ON conversation_skills(skill_id);

CREATE INDEX IF NOT EXISTS idx_project_skills_skill_id
  ON project_skills(skill_id);

CREATE INDEX IF NOT EXISTS idx_scheduled_task_runs_conversation_id
  ON scheduled_task_runs(conversation_id);

CREATE INDEX IF NOT EXISTS idx_scheduled_tasks_conversation_id
  ON scheduled_tasks(conversation_id);

CREATE INDEX IF NOT EXISTS idx_skill_categories_category_id
  ON skill_categories(category_id);

CREATE INDEX IF NOT EXISTS idx_user_feedbacks_visibility_created
  ON user_feedbacks(visibility, created_at DESC);
