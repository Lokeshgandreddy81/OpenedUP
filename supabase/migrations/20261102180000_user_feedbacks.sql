-- User feedbacks and discussion threads for product improvement and founder contact.

CREATE TABLE IF NOT EXISTS user_feedbacks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT,
  user_name TEXT,
  category TEXT NOT NULL CHECK(category IN ('idea', 'bug', 'speed', 'general')),
  sentiment TEXT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  metadata_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received', 'under_discussion', 'in_review', 'planned', 'resolved')),
  likes_count INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS feedbacks_user_created
  ON user_feedbacks(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS feedback_comments (
  id TEXT PRIMARY KEY,
  feedback_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_email TEXT,
  content TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  FOREIGN KEY(feedback_id) REFERENCES user_feedbacks(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS comments_feedback_created
  ON feedback_comments(feedback_id, created_at ASC);
