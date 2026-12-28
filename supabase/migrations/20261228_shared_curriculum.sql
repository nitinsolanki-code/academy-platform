-- Make curriculum a shared Academy resource
-- Standard curriculum is accessible to all authorized participants (user_id IS NULL)
-- Personal adjustments remain private (user_id = auth.uid())

-- Drop existing restrictive policy
DROP POLICY IF EXISTS "Users can manage their own modules" ON coaching_modules;

-- Allow reading shared curriculum (user_id IS NULL) and own records
CREATE POLICY "Users can read shared and own modules"
  ON coaching_modules FOR SELECT
  USING (user_id IS NULL OR auth.uid() = user_id);

-- Only service role can insert/update shared curriculum
-- Users can manage their own personal adjustments
CREATE POLICY "Users can manage own module adjustments"
  ON coaching_modules FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own module adjustments"
  ON coaching_modules FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Service role bypasses RLS, so shared curriculum (user_id IS NULL)
-- can only be inserted/updated via edge functions using service role key

-- Migrate existing user-owned curriculum to shared (NULL user_id)
-- This makes it accessible to any authorized participant
UPDATE coaching_modules SET user_id = NULL WHERE program_slug IN ('personal-mastery', 'executive-business');

-- Drop the unique constraint that includes user_id and recreate without it for shared content
-- Keep the constraint for user-specific adjustments
ALTER TABLE coaching_modules DROP CONSTRAINT IF EXISTS coaching_modules_user_id_program_slug_week_number_key;
ALTER TABLE coaching_modules ADD CONSTRAINT coaching_modules_program_week_unique
  UNIQUE NULLS NOT DISTINCT (user_id, program_slug, week_number);
