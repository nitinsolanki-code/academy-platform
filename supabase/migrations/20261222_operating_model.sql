-- coaching_operating_model table for AI-extracted insights from sessions
CREATE TABLE IF NOT EXISTS coaching_operating_model (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  dimension text NOT NULL,
  content text NOT NULL,
  classification_type text NOT NULL DEFAULT 'hypothesis',
  source_session_id uuid REFERENCES coaching_sessions(id),
  program_slug text,
  approved boolean DEFAULT false,
  approved_at timestamptz,
  confidence numeric(3,2) DEFAULT 0.5,
  evidence text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE coaching_operating_model ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coaching_operating_model_all" ON coaching_operating_model
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT ALL ON coaching_operating_model TO authenticated;
GRANT ALL ON coaching_operating_model TO anon;

CREATE INDEX IF NOT EXISTS idx_coaching_operating_model_user ON coaching_operating_model(user_id);
CREATE INDEX IF NOT EXISTS idx_coaching_operating_model_dimension ON coaching_operating_model(user_id, dimension);

-- Add discovery_insight and commitment_made columns to coaching_sessions if missing
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'coaching_sessions' AND column_name = 'discovery_insight') THEN
    ALTER TABLE coaching_sessions ADD COLUMN discovery_insight text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'coaching_sessions' AND column_name = 'commitment_made') THEN
    ALTER TABLE coaching_sessions ADD COLUMN commitment_made text;
  END IF;
END $$;
