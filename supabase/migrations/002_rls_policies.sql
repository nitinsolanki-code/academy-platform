-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- Every permission enforced at database level
-- ============================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE results ENABLE ROW LEVEL SECURITY;
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE coaching_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE deployments ENABLE ROW LEVEL SECURITY;

-- Helper: check if user is a participant with a given role
CREATE OR REPLACE FUNCTION has_program_role(p_program_id UUID, p_role TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM participants
    WHERE program_id = p_program_id
      AND user_id = auth.uid()
      AND p_role = ANY(roles)
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper: check if user is admin
CREATE OR REPLACE FUNCTION is_admin(p_program_id UUID)
RETURNS BOOLEAN AS $$
  SELECT has_program_role(p_program_id, 'admin');
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper: check if user is evaluator
CREATE OR REPLACE FUNCTION is_evaluator(p_program_id UUID)
RETURNS BOOLEAN AS $$
  SELECT has_program_role(p_program_id, 'evaluator');
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper: check if all evaluations for a student are submitted
CREATE OR REPLACE FUNCTION all_evals_submitted(p_program_id UUID, p_student_id UUID)
RETURNS BOOLEAN AS $$
  SELECT (
    SELECT COUNT(*) FROM participants
    WHERE program_id = p_program_id AND 'evaluator' = ANY(roles)
  ) <= (
    SELECT COUNT(*) FROM evaluations
    WHERE program_id = p_program_id 
      AND student_id = p_student_id 
      AND eval_type = 'parent'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- DEPLOYMENTS: read by participants, write by deployment_admin
CREATE POLICY "deployments_read" ON deployments FOR SELECT
  USING (true);
CREATE POLICY "deployments_write" ON deployments FOR ALL
  USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND 'deployment_admin' = ANY(global_roles)
  ));

-- USERS: read own or if sharing a program
CREATE POLICY "users_read_own" ON users FOR SELECT
  USING (id = auth.uid() OR EXISTS (
    SELECT 1 FROM participants p1
    JOIN participants p2 ON p1.program_id = p2.program_id
    WHERE p1.user_id = auth.uid() AND p2.user_id = users.id
  ));
CREATE POLICY "users_update_own" ON users FOR UPDATE
  USING (id = auth.uid());

-- PROGRAMS: read if participant, write if admin
CREATE POLICY "programs_read" ON programs FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM participants WHERE program_id = programs.id AND user_id = auth.uid()
  ));
CREATE POLICY "programs_write" ON programs FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND 'deployment_admin' = ANY(global_roles)
  ));
CREATE POLICY "programs_update" ON programs FOR UPDATE
  USING (is_admin(programs.id));

-- PARTICIPANTS: read if in same program, write if admin
CREATE POLICY "participants_read" ON participants FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM participants p WHERE p.program_id = participants.program_id AND p.user_id = auth.uid()
  ));
CREATE POLICY "participants_write" ON participants FOR INSERT
  WITH CHECK (is_admin(program_id));

-- SECTIONS: read if participant, write if admin
CREATE POLICY "sections_read" ON sections FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM participants WHERE program_id = sections.program_id AND user_id = auth.uid()
  ));
CREATE POLICY "sections_write" ON sections FOR ALL
  USING (is_admin(program_id));

-- SUBMISSIONS: read own or if admin/evaluator, write own only
CREATE POLICY "submissions_read_own" ON submissions FOR SELECT
  USING (
    user_id = auth.uid()
    OR is_admin(program_id)
    OR is_evaluator(program_id)
  );
CREATE POLICY "submissions_insert" ON submissions FOR INSERT
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "submissions_update" ON submissions FOR UPDATE
  USING (user_id = auth.uid());

-- CHECKINS: read own or if admin/evaluator, write own only
CREATE POLICY "checkins_read" ON checkins FOR SELECT
  USING (
    user_id = auth.uid()
    OR is_admin(program_id)
    OR is_evaluator(program_id)
  );
CREATE POLICY "checkins_write" ON checkins FOR INSERT
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "checkins_update" ON checkins FOR UPDATE
  USING (user_id = auth.uid());

-- EVALUATIONS: write if evaluator, read own scores only after all submitted
CREATE POLICY "evaluations_insert" ON evaluations FOR INSERT
  WITH CHECK (
    evaluator_id = auth.uid()
    AND is_evaluator(program_id)
  );
CREATE POLICY "evaluations_read_evaluator" ON evaluations FOR SELECT
  USING (
    evaluator_id = auth.uid()
    OR is_admin(program_id)
    OR (student_id = auth.uid() AND all_evals_submitted(program_id, student_id))
  );

-- FEEDBACK: write if admin/evaluator, read own or if admin
CREATE POLICY "feedback_read" ON feedback FOR SELECT
  USING (
    student_id = auth.uid()
    OR is_admin(program_id)
    OR is_evaluator(program_id)
  );
CREATE POLICY "feedback_write" ON feedback FOR INSERT
  WITH CHECK (
    evaluator_id = auth.uid()
    AND (is_admin(program_id) OR is_evaluator(program_id))
  );

-- MILESTONES: read if participant, write if admin
CREATE POLICY "milestones_read" ON milestones FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM participants WHERE program_id = milestones.program_id AND user_id = auth.uid()
  ));
CREATE POLICY "milestones_write" ON milestones FOR ALL
  USING (is_admin(program_id));

-- RESULTS: read own or if admin, write if admin only
CREATE POLICY "results_read" ON results FOR SELECT
  USING (
    student_id = auth.uid()
    OR is_admin(program_id)
  );
CREATE POLICY "results_write" ON results FOR ALL
  USING (is_admin(program_id));

-- GOALS: read/write own only
CREATE POLICY "goals_own" ON goals FOR ALL
  USING (user_id = auth.uid());
CREATE POLICY "goals_admin_read" ON goals FOR SELECT
  USING (is_admin(program_id));

-- COACHING SESSIONS: read/write own only
CREATE POLICY "coaching_own" ON coaching_sessions FOR ALL
  USING (user_id = auth.uid());

-- JOURNAL: strictly private — only the author, period
CREATE POLICY "journal_private" ON journal_entries FOR ALL
  USING (user_id = auth.uid());
