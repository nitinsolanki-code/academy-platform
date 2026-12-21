-- Multi-Program Architecture
-- Supports the hub-and-spoke model: Personal Mastery as foundation,
-- specialized programs as spokes, shared operating model across all.

-- Programs table
CREATE TABLE IF NOT EXISTS coaching_programs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  description text,
  focus text,
  duration_weeks integer,
  structure text DEFAULT 'program' CHECK (structure IN ('program', 'ongoing')),
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'available', 'active', 'paused', 'completed')),
  priority text DEFAULT 'medium' CHECK (priority IN ('immediate', 'high', 'medium', 'low')),
  discovery_sessions integer DEFAULT 6,
  discovery_completed integer DEFAULT 0,
  current_week integer DEFAULT 0,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, slug)
);

ALTER TABLE coaching_programs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coaching_programs_all" ON coaching_programs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT ALL ON coaching_programs TO authenticated;
GRANT ALL ON coaching_programs TO anon;

-- Seed the 8 programs for Nitin (will be inserted via the app on first load)
-- Not seeding here because user_id is dynamic

-- Add program_id to coaching_sessions if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_sessions' AND column_name = 'program_slug'
  ) THEN
    ALTER TABLE coaching_sessions ADD COLUMN program_slug text DEFAULT 'personal-mastery';
  END IF;
END $$;

-- Add program context to coaching_operating_model
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_operating_model' AND column_name = 'program_slug'
  ) THEN
    ALTER TABLE coaching_operating_model ADD COLUMN program_slug text;
  END IF;
END $$;

-- Coaching modes log — tracks which mode was used per session
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_sessions' AND column_name = 'coaching_mode'
  ) THEN
    ALTER TABLE coaching_sessions ADD COLUMN coaching_mode text DEFAULT 'guided'
      CHECK (coaching_mode IN ('guided', 'specialized', 'situational'));
  END IF;
END $$;
