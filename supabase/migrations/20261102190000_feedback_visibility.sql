-- Feedback defaults to private and is filtered by the trusted backend API.
ALTER TABLE user_feedbacks
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'private'
  CHECK (visibility IN ('public', 'private'));

-- Feedback and comments must only be accessed through the backend connection.
REVOKE ALL ON TABLE user_feedbacks FROM anon, authenticated;
REVOKE ALL ON TABLE feedback_comments FROM anon, authenticated;

ALTER TABLE user_feedbacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback_comments ENABLE ROW LEVEL SECURITY;
