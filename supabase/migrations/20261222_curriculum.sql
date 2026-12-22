-- 12-Week Personal Mastery Curriculum
CREATE TABLE IF NOT EXISTS coaching_modules (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  program_slug text NOT NULL DEFAULT 'personal-mastery',
  week_number integer NOT NULL,
  title text NOT NULL,
  subtitle text,
  objectives text[],
  key_principles text[],
  coaching_playbook text,
  exercises text[],
  daily_cards text[],
  real_world_application text,
  reinforcement text,
  success_indicators text[],
  completion_criteria text,
  source_experts text[],
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, program_slug, week_number)
);

ALTER TABLE coaching_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coaching_modules_all" ON coaching_modules
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT ALL ON coaching_modules TO authenticated;
GRANT ALL ON coaching_modules TO anon;
