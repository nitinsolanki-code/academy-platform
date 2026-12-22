-- API usage and cost tracking
CREATE TABLE IF NOT EXISTS coaching_usage (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users NOT NULL,
  session_id uuid REFERENCES coaching_sessions(id),
  provider text NOT NULL,
  model text NOT NULL,
  input_tokens integer DEFAULT 0,
  output_tokens integer DEFAULT 0,
  estimated_cost_usd numeric(10,6) DEFAULT 0,
  call_type text DEFAULT 'coaching',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE coaching_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coaching_usage_all" ON coaching_usage
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT ALL ON coaching_usage TO authenticated;
GRANT ALL ON coaching_usage TO anon;

CREATE INDEX IF NOT EXISTS idx_coaching_usage_user ON coaching_usage(user_id);
CREATE INDEX IF NOT EXISTS idx_coaching_usage_date ON coaching_usage(user_id, created_at);
