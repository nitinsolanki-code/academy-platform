-- Academy Knowledge Foundation: Shared Knowledge Architecture
-- Date: 2026-12-26
-- Purpose: Separate Academy-managed shared knowledge from user-specific private data
--
-- Academy knowledge (experts, frameworks, principles, interventions) should be:
--   - Readable by ALL authenticated Academy users
--   - Writable only by administrators (service role)
--   - NOT tied to individual user ownership for read access
--
-- User-specific data (sessions, operating model, commitments, insights) remains:
--   - Readable/writable only by the owning user
--   - Strictly isolated via RLS

-- ═══ KNOWLEDGE PRINCIPLES — shared read access ═══
DROP POLICY IF EXISTS "Users can view knowledge_principles" ON knowledge_principles;
DROP POLICY IF EXISTS "knowledge_principles_select" ON knowledge_principles;
DROP POLICY IF EXISTS "Authenticated users read all knowledge_principles" ON knowledge_principles;

CREATE POLICY "Authenticated users read all knowledge_principles" 
  ON knowledge_principles FOR SELECT 
  TO authenticated 
  USING (true);

-- ═══ KNOWLEDGE INTERVENTIONS — shared read access ═══
DROP POLICY IF EXISTS "Users can view knowledge_interventions" ON knowledge_interventions;
DROP POLICY IF EXISTS "knowledge_interventions_select" ON knowledge_interventions;
DROP POLICY IF EXISTS "Authenticated users read all knowledge_interventions" ON knowledge_interventions;

CREATE POLICY "Authenticated users read all knowledge_interventions"
  ON knowledge_interventions FOR SELECT
  TO authenticated
  USING (true);

-- ═══ KNOWLEDGE EXPERTS — shared read access ═══
DROP POLICY IF EXISTS "Users can view knowledge_experts" ON knowledge_experts;
DROP POLICY IF EXISTS "knowledge_experts_select" ON knowledge_experts;
DROP POLICY IF EXISTS "Authenticated users read all knowledge_experts" ON knowledge_experts;

CREATE POLICY "Authenticated users read all knowledge_experts"
  ON knowledge_experts FOR SELECT
  TO authenticated
  USING (true);

-- ═══ KNOWLEDGE FRAMEWORKS — shared read access ═══
DROP POLICY IF EXISTS "Users can view knowledge_frameworks" ON knowledge_frameworks;
DROP POLICY IF EXISTS "knowledge_frameworks_select" ON knowledge_frameworks;
DROP POLICY IF EXISTS "Authenticated users read all knowledge_frameworks" ON knowledge_frameworks;

CREATE POLICY "Authenticated users read all knowledge_frameworks"
  ON knowledge_frameworks FOR SELECT
  TO authenticated
  USING (true);

-- Write access remains restricted to service role (no INSERT/UPDATE/DELETE policies for authenticated)
-- This means only edge functions using the service role key can modify knowledge records
