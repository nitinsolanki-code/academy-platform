-- Coaching Operating Model
-- Maintains an evolving understanding of the participant across 12 dimensions
-- Each entry is classified by certainty level and requires approval for durable insights

CREATE TABLE IF NOT EXISTS coaching_operating_model (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  dimension text NOT NULL CHECK (dimension IN (
    'identity', 'strengths', 'motivations', 'internal_barriers',
    'external_barriers', 'decision_patterns', 'emotional_triggers',
    'recovery_patterns', 'behavioral_tendencies', 'relationship_patterns',
    'protective_behaviors', 'effective_interventions'
  )),
  content text NOT NULL,
  classification text NOT NULL DEFAULT 'hypothesis' CHECK (classification IN (
    'confirmed_fact', 'stated_aspiration', 'self_reported_tendency',
    'observed_behavior', 'hypothesis', 'confirmed_insight',
    'rejected_hypothesis', 'effective_intervention'
  )),
  supporting_context text,
  source_session_id uuid REFERENCES coaching_sessions(id),
  approved boolean DEFAULT false,
  approved_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE coaching_operating_model ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coaching_operating_model_all" ON coaching_operating_model
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- GRANT permissions
GRANT ALL ON coaching_operating_model TO authenticated;
GRANT ALL ON coaching_operating_model TO anon;

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_operating_model_user_dimension
  ON coaching_operating_model (user_id, dimension);
