-- =============================================================================
-- Transformation Objectives — Universal framework for personal development goals
-- 2026-12-29
--
-- Creates: transformation_objectives, objective_evidence
-- Supports: cross-program objectives, versioning, lifecycle, progress tracking
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. transformation_objectives — what the individual wants to change
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transformation_objectives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Core definition
  objective TEXT NOT NULL,
  development_domain TEXT NOT NULL,
  current_state TEXT,
  desired_state TEXT,
  motivation TEXT,

  -- Assessment criteria
  success_criteria TEXT[],
  behavioral_indicators TEXT[],

  -- Organization
  priority INTEGER DEFAULT 5 CHECK (priority BETWEEN 1 AND 10),
  target_timeframe TEXT,  -- '30d', '90d', '6m', '1y', '2y'
  related_programs TEXT[] DEFAULT '{}',

  -- Provenance
  source TEXT NOT NULL DEFAULT 'user_defined' CHECK (source IN (
    'user_defined', 'coach_proposed', 'discovery_derived', 'session_derived'
  )),
  source_session_id UUID REFERENCES coaching_sessions(id),

  -- Lifecycle
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN (
    'proposed', 'active', 'paused', 'achieved', 'revised', 'archived'
  )),

  -- Coaching intelligence links (advisory, not strict FK)
  related_operating_model_ids UUID[] DEFAULT '{}',

  -- Versioning — revision chain via self-reference
  version INTEGER NOT NULL DEFAULT 1,
  previous_version_id UUID REFERENCES transformation_objectives(id),
  revision_reason TEXT,

  -- Timestamps
  activated_at TIMESTAMPTZ,
  achieved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_transformation_objectives_user
  ON transformation_objectives(user_id);
CREATE INDEX IF NOT EXISTS idx_transformation_objectives_user_status
  ON transformation_objectives(user_id, status);
CREATE INDEX IF NOT EXISTS idx_transformation_objectives_programs
  ON transformation_objectives USING GIN (related_programs);

-- RLS
ALTER TABLE transformation_objectives ENABLE ROW LEVEL SECURITY;

CREATE POLICY "objectives_select_own"
  ON transformation_objectives FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "objectives_insert_own"
  ON transformation_objectives FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "objectives_update_own"
  ON transformation_objectives FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "objectives_delete_own"
  ON transformation_objectives FOR DELETE
  USING (auth.uid() = user_id);

-- Grants
GRANT ALL ON transformation_objectives TO authenticated;
GRANT ALL ON transformation_objectives TO service_role;

-- Updated_at trigger
CREATE TRIGGER update_transformation_objectives_updated_at
  BEFORE UPDATE ON transformation_objectives
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ---------------------------------------------------------------------------
-- 2. coaching_commitments — structured actions supporting objectives
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coaching_commitments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- What
  action TEXT NOT NULL,
  context TEXT,  -- why this commitment matters

  -- Source
  source_session_id UUID REFERENCES coaching_sessions(id),
  program_slug TEXT,

  -- Related objectives (many-to-many via array — simple, sufficient for advisory link)
  related_objective_ids UUID[] DEFAULT '{}',

  -- Scheduling
  due_date DATE,
  follow_up_date DATE,

  -- Lifecycle
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN (
    'active', 'completed', 'missed', 'revised', 'cancelled'
  )),
  completion_evidence TEXT,
  barriers TEXT,
  user_reflection TEXT,
  completed_at TIMESTAMPTZ,
  revised_at TIMESTAMPTZ,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_commitments_user
  ON coaching_commitments(user_id);
CREATE INDEX IF NOT EXISTS idx_commitments_user_status
  ON coaching_commitments(user_id, status);
CREATE INDEX IF NOT EXISTS idx_commitments_session
  ON coaching_commitments(source_session_id);
CREATE INDEX IF NOT EXISTS idx_commitments_objectives
  ON coaching_commitments USING GIN (related_objective_ids);

-- RLS
ALTER TABLE coaching_commitments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "commitments_select_own"
  ON coaching_commitments FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "commitments_insert_own"
  ON coaching_commitments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "commitments_update_own"
  ON coaching_commitments FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "commitments_delete_own"
  ON coaching_commitments FOR DELETE
  USING (auth.uid() = user_id);

GRANT ALL ON coaching_commitments TO authenticated;
GRANT ALL ON coaching_commitments TO service_role;

CREATE TRIGGER update_commitments_updated_at
  BEFORE UPDATE ON coaching_commitments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Post-session processing columns on coaching_sessions
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_sessions' AND column_name = 'processing_status') THEN
    ALTER TABLE coaching_sessions ADD COLUMN processing_status TEXT DEFAULT 'pending'
      CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed', 'skipped'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_sessions' AND column_name = 'processed_at') THEN
    ALTER TABLE coaching_sessions ADD COLUMN processed_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_name = 'coaching_sessions' AND column_name = 'processing_version') THEN
    ALTER TABLE coaching_sessions ADD COLUMN processing_version TEXT;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Journal privacy control
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_name = 'journal_entries' AND column_name = 'share_with_coach') THEN
    ALTER TABLE journal_entries ADD COLUMN share_with_coach BOOLEAN DEFAULT false;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 5. Verification queries (run after migration)
-- ---------------------------------------------------------------------------
-- SELECT count(*) FROM transformation_objectives;  -- should be 0
-- SELECT count(*) FROM coaching_commitments;  -- should be 0
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'coaching_sessions' AND column_name IN ('processing_status', 'processed_at', 'processing_version');  -- should return 3 rows
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'journal_entries' AND column_name = 'share_with_coach';  -- should return 1 row
