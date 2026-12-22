-- Session lifecycle status
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_sessions' AND column_name = 'session_status'
  ) THEN
    ALTER TABLE coaching_sessions ADD COLUMN session_status text DEFAULT 'completed'
      CHECK (session_status IN ('test', 'interrupted', 'in_progress', 'completed', 'abandoned'));
  END IF;
END $$;

-- Add created_at if missing (needed for some queries)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_sessions' AND column_name = 'created_at'
  ) THEN
    ALTER TABLE coaching_sessions ADD COLUMN created_at timestamptz DEFAULT now();
  END IF;
END $$;

-- Mark short sessions (under 2 minutes) as tests
UPDATE coaching_sessions
SET session_status = 'test'
WHERE coaching_context->>'duration' IS NOT NULL
  AND (coaching_context->>'duration')::int < 120
  AND session_status = 'completed';
