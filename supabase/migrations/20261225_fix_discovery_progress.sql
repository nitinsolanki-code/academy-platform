-- Fix discovery progression based on actual session evidence
-- The coaching_profiles.life_ratings.discoverySession field may be 0/null
-- even though coaching_sessions has records of completed discovery stages.

-- Count actual discovery sessions from coaching_sessions and update the profile
DO $$
DECLARE
  actual_count integer;
  current_ratings jsonb;
BEGIN
  -- Count distinct discovery session numbers from real sessions
  SELECT COUNT(DISTINCT (coaching_context->>'discovery_num')::int)
  INTO actual_count
  FROM coaching_sessions
  WHERE user_id = 'e3b904bd-cae2-4561-93e7-9cbf4e6a57d3'
    AND coaching_context->>'discovery_num' IS NOT NULL
    AND session_status IS DISTINCT FROM 'test';

  -- Get current life_ratings
  SELECT COALESCE(life_ratings, '{}'::jsonb)
  INTO current_ratings
  FROM coaching_profiles
  WHERE user_id = 'e3b904bd-cae2-4561-93e7-9cbf4e6a57d3';

  -- Update discoverySession to match actual count
  IF actual_count > 0 THEN
    UPDATE coaching_profiles
    SET life_ratings = current_ratings || jsonb_build_object('discoverySession', actual_count)
    WHERE user_id = 'e3b904bd-cae2-4561-93e7-9cbf4e6a57d3';

    RAISE NOTICE 'Updated discoverySession to % (was %)', actual_count, current_ratings->>'discoverySession';
  ELSE
    RAISE NOTICE 'No discovery sessions found in coaching_sessions';
  END IF;
END $$;

-- Verify
SELECT
  life_ratings->>'discoverySession' as discovery_session,
  life_ratings
FROM coaching_profiles
WHERE user_id = 'e3b904bd-cae2-4561-93e7-9cbf4e6a57d3';
