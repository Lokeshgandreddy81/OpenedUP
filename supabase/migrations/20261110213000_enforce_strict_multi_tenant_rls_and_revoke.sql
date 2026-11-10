-- ==============================================================================
-- DECLARATIVE MIGRATION: ENFORCE STRICT MULTI-TENANT RLS POLICIES & SECURITY DEFENSE
-- ==============================================================================
-- 1. Revoke public/anon/authenticated execution on rls_auto_enable trigger function.
-- 2. Revoke direct PostgREST access from anon and authenticated on all application tables.
-- 3. Define explicit Row Level Security (RLS) policies for all 19 application tables,
--    guaranteeing strict multi-tenant tenant isolation so no user can access another
--    user's projects, sessions, artifacts, or chapters.
-- ==============================================================================

-- 1. Security Definer RPC Remediation
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

-- 2. Revoke Direct Table Grants from anon & authenticated roles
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

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ROUTINES FROM anon, authenticated;

-- 3. Strict Multi-Tenant Row Level Security Policies

-- Conversations
DROP POLICY IF EXISTS conversations_isolation_policy ON conversations;
CREATE POLICY conversations_isolation_policy ON conversations
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Chat Messages
DROP POLICY IF EXISTS chat_messages_isolation_policy ON chat_messages;
CREATE POLICY chat_messages_isolation_policy ON chat_messages
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Chat Artifacts (Private to user unless explicitly shared)
DROP POLICY IF EXISTS chat_artifacts_select_policy ON chat_artifacts;
CREATE POLICY chat_artifacts_select_policy ON chat_artifacts
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()::text) OR is_shared = 1);

DROP POLICY IF EXISTS chat_artifacts_modify_policy ON chat_artifacts;
CREATE POLICY chat_artifacts_modify_policy ON chat_artifacts
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Chat Artifact Versions
DROP POLICY IF EXISTS chat_artifact_versions_isolation_policy ON chat_artifact_versions;
CREATE POLICY chat_artifact_versions_isolation_policy ON chat_artifact_versions
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Project Snapshots (Strict user isolation for projects, sessions, and chapters)
DROP POLICY IF EXISTS project_snapshots_isolation_policy ON project_snapshots;
CREATE POLICY project_snapshots_isolation_policy ON project_snapshots
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Project Skills
DROP POLICY IF EXISTS project_skills_isolation_policy ON project_skills;
CREATE POLICY project_skills_isolation_policy ON project_skills
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Provider Credentials (Strict user isolation for encrypted API keys)
DROP POLICY IF EXISTS provider_credentials_isolation_policy ON provider_credentials;
CREATE POLICY provider_credentials_isolation_policy ON provider_credentials
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Scheduled Tasks
DROP POLICY IF EXISTS scheduled_tasks_isolation_policy ON scheduled_tasks;
CREATE POLICY scheduled_tasks_isolation_policy ON scheduled_tasks
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Scheduled Task Runs
DROP POLICY IF EXISTS scheduled_task_runs_isolation_policy ON scheduled_task_runs;
CREATE POLICY scheduled_task_runs_isolation_policy ON scheduled_task_runs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Skills (Builtin/directory visible to all; custom skills isolated to owner)
DROP POLICY IF EXISTS skills_select_policy ON skills;
CREATE POLICY skills_select_policy ON skills
  FOR SELECT TO authenticated
  USING (scope IN ('builtin', 'directory') OR owner_id = (SELECT auth.uid()::text));

DROP POLICY IF EXISTS skills_modify_policy ON skills;
CREATE POLICY skills_modify_policy ON skills
  FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.uid()::text))
  WITH CHECK (owner_id = (SELECT auth.uid()::text));

-- Skill Files
DROP POLICY IF EXISTS skill_files_select_policy ON skill_files;
CREATE POLICY skill_files_select_policy ON skill_files
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM skills s
      WHERE s.id = skill_id
        AND (s.scope IN ('builtin', 'directory') OR s.owner_id = (SELECT auth.uid()::text))
    )
  );

DROP POLICY IF EXISTS skill_files_modify_policy ON skill_files;
CREATE POLICY skill_files_modify_policy ON skill_files
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM skills s
      WHERE s.id = skill_id AND s.owner_id = (SELECT auth.uid()::text)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM skills s
      WHERE s.id = skill_id AND s.owner_id = (SELECT auth.uid()::text)
    )
  );

-- Conversation Skills
DROP POLICY IF EXISTS conversation_skills_isolation_policy ON conversation_skills;
CREATE POLICY conversation_skills_isolation_policy ON conversation_skills
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = conversation_id AND c.user_id = (SELECT auth.uid()::text)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = conversation_id AND c.user_id = (SELECT auth.uid()::text)
    )
  );

-- Skill Usage
DROP POLICY IF EXISTS skill_usage_isolation_policy ON skill_usage;
CREATE POLICY skill_usage_isolation_policy ON skill_usage
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Categories (Global catalog)
DROP POLICY IF EXISTS categories_select_policy ON categories;
CREATE POLICY categories_select_policy ON categories
  FOR SELECT TO authenticated
  USING (true);

-- Skill Categories
DROP POLICY IF EXISTS skill_categories_select_policy ON skill_categories;
CREATE POLICY skill_categories_select_policy ON skill_categories
  FOR SELECT TO authenticated
  USING (true);

-- Skill Versions
DROP POLICY IF EXISTS skill_versions_select_policy ON skill_versions;
CREATE POLICY skill_versions_select_policy ON skill_versions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM skills s
      WHERE s.id = skill_id
        AND (s.scope IN ('builtin', 'directory') OR s.owner_id = (SELECT auth.uid()::text))
    )
  );

DROP POLICY IF EXISTS skill_versions_modify_policy ON skill_versions;
CREATE POLICY skill_versions_modify_policy ON skill_versions
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM skills s
      WHERE s.id = skill_id AND s.owner_id = (SELECT auth.uid()::text)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM skills s
      WHERE s.id = skill_id AND s.owner_id = (SELECT auth.uid()::text)
    )
  );

-- Skill Agents
DROP POLICY IF EXISTS skill_agents_select_policy ON skill_agents;
CREATE POLICY skill_agents_select_policy ON skill_agents
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM skills s
      WHERE s.id = skill_id
        AND (s.scope IN ('builtin', 'directory') OR s.owner_id = (SELECT auth.uid()::text))
    )
  );

DROP POLICY IF EXISTS skill_agents_modify_policy ON skill_agents;
CREATE POLICY skill_agents_modify_policy ON skill_agents
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM skills s
      WHERE s.id = skill_id AND s.owner_id = (SELECT auth.uid()::text)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM skills s
      WHERE s.id = skill_id AND s.owner_id = (SELECT auth.uid()::text)
    )
  );

-- User Feedbacks (Public feedback or user's own private submissions)
DROP POLICY IF EXISTS user_feedbacks_select_policy ON user_feedbacks;
CREATE POLICY user_feedbacks_select_policy ON user_feedbacks
  FOR SELECT TO authenticated
  USING (visibility = 'public' OR user_id = (SELECT auth.uid()::text));

DROP POLICY IF EXISTS user_feedbacks_insert_policy ON user_feedbacks;
CREATE POLICY user_feedbacks_insert_policy ON user_feedbacks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()::text));

DROP POLICY IF EXISTS user_feedbacks_modify_policy ON user_feedbacks;
CREATE POLICY user_feedbacks_modify_policy ON user_feedbacks
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()::text))
  WITH CHECK (user_id = (SELECT auth.uid()::text));

-- Feedback Comments
DROP POLICY IF EXISTS feedback_comments_select_policy ON feedback_comments;
CREATE POLICY feedback_comments_select_policy ON feedback_comments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_feedbacks f
      WHERE f.id = feedback_id
        AND (f.visibility = 'public' OR f.user_id = (SELECT auth.uid()::text))
    )
  );

DROP POLICY IF EXISTS feedback_comments_insert_policy ON feedback_comments;
CREATE POLICY feedback_comments_insert_policy ON feedback_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_feedbacks f
      WHERE f.id = feedback_id
        AND (f.visibility = 'public' OR f.user_id = (SELECT auth.uid()::text))
    )
  );
