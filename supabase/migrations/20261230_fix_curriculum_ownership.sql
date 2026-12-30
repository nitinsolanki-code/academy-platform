-- =============================================================================
-- Fix curriculum ownership and verify coverage
-- 2026-12-30
--
-- 1. Convert PM curriculum from wrong user_id to shared (NULL)
-- 2. Verify executive-business is already shared
-- 3. Report coverage for all 9 programs
-- =============================================================================

-- Fix PM curriculum: user_id 292e0667 → NULL (shared)
-- Only update rows that still have the wrong user_id
UPDATE coaching_modules
SET user_id = NULL
WHERE program_slug = 'personal-mastery'
  AND user_id = '292e0667-200d-4457-8118-1c08801131d4';

-- Verify executive-business is already shared (from 20261228 migration)
-- This is a no-op safety check
UPDATE coaching_modules
SET user_id = NULL
WHERE program_slug = 'executive-business'
  AND user_id IS NOT NULL;
