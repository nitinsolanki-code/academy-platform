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

-- RLS: only the user can read/write their own config
ALTER TABLE coaching_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own config" ON coaching_config
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own config" ON coaching_config
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own config" ON coaching_config
  FOR UPDATE USING (auth.uid() = user_id);
