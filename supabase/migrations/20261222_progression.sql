-- Explicit discovery and curriculum progression tracking
-- Separates progression from raw session count

CREATE TABLE IF NOT EXISTS coaching_progress (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  program_slug text NOT NULL DEFAULT 'personal-mastery',
  
  -- Discovery tracking
  discovery_completed integer DEFAULT 0,
  discovery_sessions_done integer[] DEFAULT '{}',
  
  -- Curriculum tracking  
  current_week integer DEFAULT 0,
  weeks_completed integer[] DEFAULT '{}',
  program_activated_at timestamptz,
  
  -- Advancement requires participant approval
  pending_advancement boolean DEFAULT false,
  advancement_criteria_met text,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, program_slug)
);

ALTER TABLE coaching_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coaching_progress_all" ON coaching_progress
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT ALL ON coaching_progress TO authenticated;
GRANT ALL ON coaching_progress TO anon;

-- Add session classification columns to coaching_sessions
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'coaching_sessions' AND column_name = 'session_category') THEN
    ALTER TABLE coaching_sessions ADD COLUMN session_category text DEFAULT 'coaching'
      CHECK (session_category IN ('discovery', 'coaching', 'reinforcement', 'situational', 'test', 'lab'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'coaching_sessions' AND column_name = 'prompt_version') THEN
    ALTER TABLE coaching_sessions ADD COLUMN prompt_version text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'coaching_sessions' AND column_name = 'resolved_model') THEN
    ALTER TABLE coaching_sessions ADD COLUMN resolved_model text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'coaching_sessions' AND column_name = 'prompt_source') THEN
    ALTER TABLE coaching_sessions ADD COLUMN prompt_source text;
  END IF;
END $$;
