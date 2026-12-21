-- Fix coaching session persistence
-- 1. Make program_id nullable (voice sessions don't require a program)
ALTER TABLE coaching_sessions ALTER COLUMN program_id DROP NOT NULL;

-- 2. Create coaching_messages table for transcript storage
CREATE TABLE IF NOT EXISTS coaching_messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  session_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'coach')),
  content text NOT NULL,
  session_mode text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE coaching_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coaching_messages_all" ON coaching_messages
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT ALL ON coaching_messages TO authenticated;
GRANT ALL ON coaching_messages TO anon;

-- Index for fast transcript lookup
CREATE INDEX IF NOT EXISTS idx_coaching_messages_session ON coaching_messages(session_id);
CREATE INDEX IF NOT EXISTS idx_coaching_messages_user ON coaching_messages(user_id);

-- Ensure coaching_sessions has GRANT permissions
GRANT ALL ON coaching_sessions TO authenticated;
GRANT ALL ON coaching_sessions TO anon;
