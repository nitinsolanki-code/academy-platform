-- Add voice_id to coaching_config
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_config' AND column_name = 'voice_id'
  ) THEN
    ALTER TABLE coaching_config ADD COLUMN voice_id text DEFAULT '';
  END IF;
END $$;

-- Add coaching phase tracking columns to coaching_programs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_programs' AND column_name = 'current_phase'
  ) THEN
    ALTER TABLE coaching_programs ADD COLUMN current_phase text DEFAULT 'orientation'
      CHECK (current_phase IN ('orientation', 'discovery', 'development', 'integration'));
    ALTER TABLE coaching_programs ADD COLUMN phase_started_at timestamptz;
    ALTER TABLE coaching_programs ADD COLUMN orientation_completed boolean DEFAULT false;
    ALTER TABLE coaching_programs ADD COLUMN weekly_schedule jsonb DEFAULT '{"preferred_days": ["mon", "wed", "fri"], "light_weeks": false}'::jsonb;
  END IF;
END $$;

-- Add session quality review columns to coaching_sessions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_sessions' AND column_name = 'quality_rating'
  ) THEN
    ALTER TABLE coaching_sessions ADD COLUMN quality_rating integer CHECK (quality_rating BETWEEN 1 AND 5);
    ALTER TABLE coaching_sessions ADD COLUMN quality_notes text;
    ALTER TABLE coaching_sessions ADD COLUMN session_helpful boolean;
    ALTER TABLE coaching_sessions ADD COLUMN commitment_made text;
    ALTER TABLE coaching_sessions ADD COLUMN discovery_insight text;
  END IF;
END $$;
