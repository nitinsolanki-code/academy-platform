-- Knowledge Library Architecture
-- Structured hierarchy: Expert → Resource → Framework → Principle → Intervention → Exercise

-- Experts / Contributors
CREATE TABLE IF NOT EXISTS knowledge_experts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  name text NOT NULL,
  specialty text,
  programs text[] DEFAULT '{}',
  evidence_level integer DEFAULT 3 CHECK (evidence_level BETWEEN 1 AND 6),
  notes text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, name)
);

-- Source Resources (books, videos, articles, podcasts)
CREATE TABLE IF NOT EXISTS knowledge_resources (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  expert_id uuid REFERENCES knowledge_experts(id),
  title text NOT NULL,
  resource_type text DEFAULT 'book' CHECK (resource_type IN ('book', 'video', 'article', 'podcast', 'paper', 'course', 'notes', 'framework_doc')),
  url text,
  programs text[] DEFAULT '{}',
  status text DEFAULT 'cataloged' CHECK (status IN ('cataloged', 'reviewed', 'incorporated')),
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Frameworks and Methodologies
CREATE TABLE IF NOT EXISTS knowledge_frameworks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  name text NOT NULL,
  source_expert_id uuid REFERENCES knowledge_experts(id),
  source_resource_id uuid REFERENCES knowledge_resources(id),
  description text,
  programs text[] DEFAULT '{}',
  evidence_level integer DEFAULT 3 CHECK (evidence_level BETWEEN 1 AND 6),
  created_at timestamptz DEFAULT now()
);

-- Coaching Principles (extracted from resources)
CREATE TABLE IF NOT EXISTS knowledge_principles (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  principle text NOT NULL,
  source_expert_id uuid REFERENCES knowledge_experts(id),
  source_resource_id uuid REFERENCES knowledge_resources(id),
  framework_id uuid REFERENCES knowledge_frameworks(id),
  programs text[] DEFAULT '{}',
  evidence_level integer DEFAULT 3 CHECK (evidence_level BETWEEN 1 AND 6),
  use_when text,
  coaching_question text,
  status text DEFAULT 'proposed' CHECK (status IN ('proposed', 'approved', 'rejected')),
  created_at timestamptz DEFAULT now()
);

-- Coaching Interventions (practical techniques)
CREATE TABLE IF NOT EXISTS knowledge_interventions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  name text NOT NULL,
  description text,
  principle_id uuid REFERENCES knowledge_principles(id),
  framework_id uuid REFERENCES knowledge_frameworks(id),
  programs text[] DEFAULT '{}',
  barrier_type text,
  exercise_instructions text,
  real_world_application text,
  reinforcement_strategy text,
  created_at timestamptz DEFAULT now()
);

-- RLS for all knowledge tables
ALTER TABLE knowledge_experts ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_frameworks ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_principles ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_interventions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "knowledge_experts_all" ON knowledge_experts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "knowledge_resources_all" ON knowledge_resources FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "knowledge_frameworks_all" ON knowledge_frameworks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "knowledge_principles_all" ON knowledge_principles FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "knowledge_interventions_all" ON knowledge_interventions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT ALL ON knowledge_experts TO authenticated;
GRANT ALL ON knowledge_resources TO authenticated;
GRANT ALL ON knowledge_frameworks TO authenticated;
GRANT ALL ON knowledge_principles TO authenticated;
GRANT ALL ON knowledge_interventions TO authenticated;
GRANT ALL ON knowledge_experts TO anon;
GRANT ALL ON knowledge_resources TO anon;
GRANT ALL ON knowledge_frameworks TO anon;
GRANT ALL ON knowledge_principles TO anon;
GRANT ALL ON knowledge_interventions TO anon;
