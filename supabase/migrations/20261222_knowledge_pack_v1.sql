-- Knowledge Pack v1.0 import — schema extensions and data merge
-- Adds fields from ChatGPT's curated pack while preserving existing data

-- Extend knowledge_principles with pack metadata
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_principles' AND column_name = 'stable_id') THEN
    ALTER TABLE knowledge_principles ADD COLUMN stable_id text UNIQUE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_principles' AND column_name = 'title') THEN
    ALTER TABLE knowledge_principles ADD COLUMN title text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_principles' AND column_name = 'source_ids') THEN
    ALTER TABLE knowledge_principles ADD COLUMN source_ids text[];
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_principles' AND column_name = 'limitations') THEN
    ALTER TABLE knowledge_principles ADD COLUMN limitations text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_principles' AND column_name = 'review_status') THEN
    ALTER TABLE knowledge_principles ADD COLUMN review_status text DEFAULT 'draft_for_owner_approval';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_principles' AND column_name = 'content_origin') THEN
    ALTER TABLE knowledge_principles ADD COLUMN content_origin text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_principles' AND column_name = 'tags') THEN
    ALTER TABLE knowledge_principles ADD COLUMN tags text[];
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_principles' AND column_name = 'weeks') THEN
    ALTER TABLE knowledge_principles ADD COLUMN weeks integer[];
  END IF;
END $$;

-- Extend knowledge_interventions with pack metadata
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_interventions' AND column_name = 'stable_id') THEN
    ALTER TABLE knowledge_interventions ADD COLUMN stable_id text UNIQUE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_interventions' AND column_name = 'principle_ids') THEN
    ALTER TABLE knowledge_interventions ADD COLUMN principle_ids text[];
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_interventions' AND column_name = 'use_when') THEN
    ALTER TABLE knowledge_interventions ADD COLUMN use_when text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_interventions' AND column_name = 'steps') THEN
    ALTER TABLE knowledge_interventions ADD COLUMN steps text[];
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_interventions' AND column_name = 'success_indicator') THEN
    ALTER TABLE knowledge_interventions ADD COLUMN success_indicator text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_interventions' AND column_name = 'do_not_use_when') THEN
    ALTER TABLE knowledge_interventions ADD COLUMN do_not_use_when text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_interventions' AND column_name = 'review_status') THEN
    ALTER TABLE knowledge_interventions ADD COLUMN review_status text DEFAULT 'draft_for_owner_approval';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_interventions' AND column_name = 'content_origin') THEN
    ALTER TABLE knowledge_interventions ADD COLUMN content_origin text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_interventions' AND column_name = 'application_example') THEN
    ALTER TABLE knowledge_interventions ADD COLUMN application_example text;
  END IF;
END $$;

-- Extend knowledge_resources with evidence tracking
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_resources' AND column_name = 'stable_id') THEN
    ALTER TABLE knowledge_resources ADD COLUMN stable_id text UNIQUE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_resources' AND column_name = 'author') THEN
    ALTER TABLE knowledge_resources ADD COLUMN author text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_resources' AND column_name = 'evidence_type') THEN
    ALTER TABLE knowledge_resources ADD COLUMN evidence_type text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_resources' AND column_name = 'scope') THEN
    ALTER TABLE knowledge_resources ADD COLUMN scope text;
  END IF;
END $$;
