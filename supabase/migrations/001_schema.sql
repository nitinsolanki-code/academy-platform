-- ============================================
-- ACADEMY PLATFORM — CORE SCHEMA
-- Portable, brand-independent, program-scoped
-- ============================================

-- Deployments: each instance of the platform
CREATE TABLE deployments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  domain TEXT,
  tagline TEXT,
  theme JSONB DEFAULT '{}',
  features JSONB DEFAULT '{}',
  ai_config JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Users: anyone on the platform
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL,
  age INTEGER,
  deployment_id UUID REFERENCES deployments(id),
  global_roles TEXT[] DEFAULT '{}',
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Programs: a learning experience (assignment, coaching, development)
CREATE TABLE programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deployment_id UUID NOT NULL REFERENCES deployments(id),
  title TEXT NOT NULL,
  program_name TEXT,
  description TEXT,
  type TEXT NOT NULL DEFAULT 'structured_assignment',
  status TEXT NOT NULL DEFAULT 'draft',
  schedule JSONB DEFAULT '{}',
  rubric JSONB DEFAULT '{}',
  rewards JSONB DEFAULT '{}',
  features JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT valid_type CHECK (type IN (
    'structured_assignment', 'personal_development', 
    'coaching', 'mentorship', 'professional'
  )),
  CONSTRAINT valid_status CHECK (status IN (
    'draft', 'active', 'completed', 'archived'
  ))
);

-- Participants: who is in each program and what role they play
CREATE TABLE participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  roles TEXT[] NOT NULL DEFAULT '{learner}',
  joined_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(program_id, user_id)
);

-- Sections: the building blocks of a program
CREATE TABLE sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  description TEXT,
  instructions TEXT,
  estimated_minutes INTEGER,
  target_date DATE,
  questions JSONB DEFAULT '[]',
  age_variants JSONB DEFAULT '{}',
  resources JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Submissions: student answers for a section
CREATE TABLE submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'draft',
  answers JSONB DEFAULT '{}',
  sources JSONB DEFAULT '[]',
  saved_at TIMESTAMPTZ DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  CONSTRAINT valid_sub_status CHECK (status IN (
    'draft', 'submitted', 'reviewed', 'revision', 'final'
  ))
);

-- Checkins: daily accountability entries
CREATE TABLE checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  checkin_date DATE NOT NULL DEFAULT CURRENT_DATE,
  accomplished TEXT,
  time_spent TEXT,
  learned TEXT,
  needs_help BOOLEAN DEFAULT false,
  help_details TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(program_id, user_id, checkin_date)
);

-- Evaluations: scores from parents, AI, or manual
CREATE TABLE evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  evaluator_id UUID REFERENCES users(id),
  eval_type TEXT NOT NULL DEFAULT 'parent',
  scores JSONB DEFAULT '{}',
  feedback JSONB DEFAULT '{}',
  total_score NUMERIC(5,2),
  submitted_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT valid_eval_type CHECK (eval_type IN (
    'parent', 'ai', 'manual', 'self'
  ))
);

-- Feedback: per-section comments from parents/evaluators
CREATE TABLE feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  evaluator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Milestones: deadlines and targets within a program
CREATE TABLE milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_date TIMESTAMPTZ,
  target_progress INTEGER,
  milestone_type TEXT DEFAULT 'submission',
  created_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT valid_milestone_type CHECK (milestone_type IN (
    'submission', 'presentation', 'review', 'evaluation', 'custom'
  ))
);

-- Results: final grades and reward status
CREATE TABLE results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app_score NUMERIC(5,2),
  parent_scores JSONB DEFAULT '{}',
  final_score NUMERIC(5,2),
  reward_amount NUMERIC(10,2),
  reward_status TEXT DEFAULT 'pending',
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT valid_reward_status CHECK (reward_status IN (
    'pending', 'approved', 'paid'
  )),
  UNIQUE(program_id, student_id)
);

-- Goals: for personal development programs
CREATE TABLE goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  target_value NUMERIC,
  current_value NUMERIC DEFAULT 0,
  goal_type TEXT DEFAULT 'one_time',
  status TEXT DEFAULT 'active',
  due_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT valid_goal_type CHECK (goal_type IN ('one_time', 'recurring')),
  CONSTRAINT valid_goal_status CHECK (status IN ('active', 'completed', 'paused'))
);

-- Coaching sessions: for coaching programs
CREATE TABLE coaching_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_number INTEGER NOT NULL DEFAULT 1,
  focus TEXT,
  summary TEXT,
  takeaways JSONB DEFAULT '[]',
  coaching_context JSONB DEFAULT '{}',
  session_date TIMESTAMPTZ DEFAULT now()
);

-- Journal: private reflections (strict access control)
CREATE TABLE journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  content TEXT,
  entry_type TEXT DEFAULT 'reflection',
  created_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT valid_entry_type CHECK (entry_type IN (
    'reflection', 'morning', 'evening', 'freeform'
  ))
);

-- Indexes for common queries
CREATE INDEX idx_participants_user ON participants(user_id);
CREATE INDEX idx_participants_program ON participants(program_id);
CREATE INDEX idx_submissions_user_section ON submissions(user_id, section_id);
CREATE INDEX idx_submissions_program ON submissions(program_id);
CREATE INDEX idx_checkins_user_date ON checkins(user_id, checkin_date);
CREATE INDEX idx_evaluations_student ON evaluations(student_id);
CREATE INDEX idx_sections_program ON sections(program_id, sort_order);
CREATE INDEX idx_programs_deployment ON programs(deployment_id);
CREATE INDEX idx_goals_user ON goals(user_id, program_id);
CREATE INDEX idx_journal_user ON journal_entries(user_id, entry_date);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_deployments_updated_at BEFORE UPDATE ON deployments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_programs_updated_at BEFORE UPDATE ON programs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
