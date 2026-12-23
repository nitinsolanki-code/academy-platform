-- Fix NULL stable_ids in knowledge_principles
-- Assign stable_ids based on row position within each program group
UPDATE knowledge_principles
SET stable_id = 'P-' || LPAD(sub.rn::text, 3, '0')
FROM (
  SELECT id, ROW_NUMBER() OVER (ORDER BY id) as rn
  FROM knowledge_principles
  WHERE stable_id IS NULL AND programs && ARRAY['personal-mastery']
  AND NOT programs && ARRAY['executive-business']
) sub
WHERE knowledge_principles.id = sub.id AND knowledge_principles.stable_id IS NULL;

UPDATE knowledge_principles
SET stable_id = 'BP-' || LPAD(sub.rn::text, 3, '0')
FROM (
  SELECT id, ROW_NUMBER() OVER (ORDER BY id) as rn
  FROM knowledge_principles
  WHERE stable_id IS NULL AND programs && ARRAY['executive-business']
) sub
WHERE knowledge_principles.id = sub.id AND knowledge_principles.stable_id IS NULL;

-- Fix NULL stable_ids in knowledge_interventions
UPDATE knowledge_interventions
SET stable_id = 'I-' || LPAD(sub.rn::text, 3, '0')
FROM (
  SELECT id, ROW_NUMBER() OVER (ORDER BY id) as rn
  FROM knowledge_interventions
  WHERE stable_id IS NULL AND programs && ARRAY['personal-mastery']
  AND NOT programs && ARRAY['executive-business']
) sub
WHERE knowledge_interventions.id = sub.id AND knowledge_interventions.stable_id IS NULL;

UPDATE knowledge_interventions
SET stable_id = 'BI-' || LPAD(sub.rn::text, 3, '0')
FROM (
  SELECT id, ROW_NUMBER() OVER (ORDER BY id) as rn
  FROM knowledge_interventions
  WHERE stable_id IS NULL AND programs && ARRAY['executive-business']
) sub
WHERE knowledge_interventions.id = sub.id AND knowledge_interventions.stable_id IS NULL;

-- Verify
SELECT 'principles' as tbl, count(*) as total, count(stable_id) as has_id, count(*) - count(stable_id) as missing_id FROM knowledge_principles
UNION ALL
SELECT 'interventions', count(*), count(stable_id), count(*) - count(stable_id) FROM knowledge_interventions;
