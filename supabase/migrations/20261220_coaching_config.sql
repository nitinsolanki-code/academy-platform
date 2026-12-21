-- Coach Configuration table
-- Stores per-user coaching preferences
CREATE TABLE IF NOT EXISTS coaching_config (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL UNIQUE,
  ai_provider text DEFAULT 'anthropic' CHECK (ai_provider IN ('anthropic', 'openai')),
  ai_model text,
  voice_provider text DEFAULT 'elevenlabs' CHECK (voice_provider IN ('elevenlabs', 'openai')),
  coaching_intensity text DEFAULT 'challenging' CHECK (coaching_intensity IN ('gentle', 'balanced', 'challenging')),
  default_duration integer DEFAULT 25,
  coaching_style text DEFAULT 'adaptive' CHECK (coaching_style IN ('adaptive', 'performance', 'transformational', 'spiritual')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE coaching_config ENABLE ROW LEVEL SECURITY;

-- Single ALL policy (simpler than separate SELECT/INSERT/UPDATE)
DROP POLICY IF EXISTS "Users can read own config" ON coaching_config;
DROP POLICY IF EXISTS "Users can insert own config" ON coaching_config;
DROP POLICY IF EXISTS "Users can update own config" ON coaching_config;
DROP POLICY IF EXISTS "coaching_config_select" ON coaching_config;
DROP POLICY IF EXISTS "coaching_config_insert" ON coaching_config;
DROP POLICY IF EXISTS "coaching_config_update" ON coaching_config;

CREATE POLICY "coaching_config_all" ON coaching_config
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- GRANT permissions (required for PostgREST API access)
GRANT ALL ON coaching_config TO authenticated;
GRANT ALL ON coaching_config TO anon;
