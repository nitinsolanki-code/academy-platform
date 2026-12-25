-- =============================================================================
-- Solanki Academy — Multi-User Architecture Migration
-- 2026-12-25
--
-- Creates: academy_user_roles, academy_invitations, coaching_enrollments
-- Adds:    cost attribution columns on coaching_sessions
-- Seeds:   existing users with appropriate roles
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Helper function: has_academy_role
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_academy_role(p_user_id uuid, p_role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.academy_user_roles
    WHERE user_id = p_user_id AND role = p_role
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. academy_user_roles — who can do what on the platform
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academy_user_roles (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role        text        NOT NULL
                          CHECK (role IN (
                            'platform_owner',
                            'administrator',
                            'parent_guardian',
                            'evaluator',
                            'learner',
                            'coaching_participant',
                            'sponsor'
                          )),
  granted_by  uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  granted_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_academy_user_roles_user_id
  ON public.academy_user_roles (user_id);

-- RLS
ALTER TABLE public.academy_user_roles ENABLE ROW LEVEL SECURITY;

-- Users can always read their own roles
DROP POLICY IF EXISTS "users_read_own_roles" ON public.academy_user_roles;
CREATE POLICY "users_read_own_roles" ON public.academy_user_roles
  FOR SELECT USING (auth.uid() = user_id);

-- Platform owners and administrators can read all roles
DROP POLICY IF EXISTS "admins_read_all_roles" ON public.academy_user_roles;
CREATE POLICY "admins_read_all_roles" ON public.academy_user_roles
  FOR SELECT USING (
    public.has_academy_role(auth.uid(), 'platform_owner')
    OR public.has_academy_role(auth.uid(), 'administrator')
  );

-- Platform owners and administrators can insert roles
DROP POLICY IF EXISTS "admins_insert_roles" ON public.academy_user_roles;
CREATE POLICY "admins_insert_roles" ON public.academy_user_roles
  FOR INSERT WITH CHECK (
    public.has_academy_role(auth.uid(), 'platform_owner')
    OR public.has_academy_role(auth.uid(), 'administrator')
  );

-- Platform owners and administrators can update roles
DROP POLICY IF EXISTS "admins_update_roles" ON public.academy_user_roles;
CREATE POLICY "admins_update_roles" ON public.academy_user_roles
  FOR UPDATE USING (
    public.has_academy_role(auth.uid(), 'platform_owner')
    OR public.has_academy_role(auth.uid(), 'administrator')
  );

-- Platform owners and administrators can delete roles
DROP POLICY IF EXISTS "admins_delete_roles" ON public.academy_user_roles;
CREATE POLICY "admins_delete_roles" ON public.academy_user_roles
  FOR DELETE USING (
    public.has_academy_role(auth.uid(), 'platform_owner')
    OR public.has_academy_role(auth.uid(), 'administrator')
  );

-- ---------------------------------------------------------------------------
-- 3. academy_invitations — gifting and onboarding
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academy_invitations (
  id                       uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  invited_by               uuid          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_email          text          NOT NULL,
  recipient_user_id        uuid          REFERENCES auth.users(id) ON DELETE SET NULL,
  roles                    text[]        NOT NULL DEFAULT '{}',
  programs                 jsonb         NOT NULL DEFAULT '[]'::jsonb,
  access_duration_days     integer,
  monthly_spending_limit   numeric(10,2),
  session_allowance_monthly integer,
  status                   text          NOT NULL DEFAULT 'pending'
                                         CHECK (status IN ('pending','accepted','expired','revoked')),
  message                  text,
  token                    text          UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  created_at               timestamptz   NOT NULL DEFAULT now(),
  accepted_at              timestamptz,
  expires_at               timestamptz
);

CREATE INDEX IF NOT EXISTS idx_academy_invitations_recipient_email
  ON public.academy_invitations (recipient_email);
CREATE INDEX IF NOT EXISTS idx_academy_invitations_token
  ON public.academy_invitations (token);

-- RLS
ALTER TABLE public.academy_invitations ENABLE ROW LEVEL SECURITY;

-- Creators can read their own invitations
DROP POLICY IF EXISTS "creators_read_own_invitations" ON public.academy_invitations;
CREATE POLICY "creators_read_own_invitations" ON public.academy_invitations
  FOR SELECT USING (auth.uid() = invited_by);

-- Recipients can read invitations sent to them (by email match or user_id)
DROP POLICY IF EXISTS "recipients_read_invitations" ON public.academy_invitations;
CREATE POLICY "recipients_read_invitations" ON public.academy_invitations
  FOR SELECT USING (
    auth.uid() = recipient_user_id
    OR recipient_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  );

-- Platform owners can read all invitations
DROP POLICY IF EXISTS "owners_read_all_invitations" ON public.academy_invitations;
CREATE POLICY "owners_read_all_invitations" ON public.academy_invitations
  FOR SELECT USING (
    public.has_academy_role(auth.uid(), 'platform_owner')
  );

-- Admins and owners can create invitations
DROP POLICY IF EXISTS "admins_insert_invitations" ON public.academy_invitations;
CREATE POLICY "admins_insert_invitations" ON public.academy_invitations
  FOR INSERT WITH CHECK (
    public.has_academy_role(auth.uid(), 'platform_owner')
    OR public.has_academy_role(auth.uid(), 'administrator')
    OR public.has_academy_role(auth.uid(), 'sponsor')
  );

-- Creators can update their own invitations (revoke, etc.)
DROP POLICY IF EXISTS "creators_update_invitations" ON public.academy_invitations;
CREATE POLICY "creators_update_invitations" ON public.academy_invitations
  FOR UPDATE USING (auth.uid() = invited_by);

-- Recipients can update (accept) invitations sent to them
DROP POLICY IF EXISTS "recipients_update_invitations" ON public.academy_invitations;
CREATE POLICY "recipients_update_invitations" ON public.academy_invitations
  FOR UPDATE USING (
    auth.uid() = recipient_user_id
    OR recipient_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  );

-- ---------------------------------------------------------------------------
-- 4. coaching_enrollments — per-user program participation
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coaching_enrollments (
  id               uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  program_slug     text          NOT NULL,
  status           text          NOT NULL DEFAULT 'active'
                                 CHECK (status IN ('active','paused','completed','expired')),
  sponsor_user_id  uuid          REFERENCES auth.users(id) ON DELETE SET NULL,
  invitation_id    uuid          REFERENCES public.academy_invitations(id) ON DELETE SET NULL,
  coach_config     jsonb         NOT NULL DEFAULT '{}'::jsonb,
  started_at       timestamptz   NOT NULL DEFAULT now(),
  expires_at       timestamptz,
  UNIQUE (user_id, program_slug)
);

CREATE INDEX IF NOT EXISTS idx_coaching_enrollments_user_id
  ON public.coaching_enrollments (user_id);
CREATE INDEX IF NOT EXISTS idx_coaching_enrollments_sponsor
  ON public.coaching_enrollments (sponsor_user_id);

-- RLS
ALTER TABLE public.coaching_enrollments ENABLE ROW LEVEL SECURITY;

-- Users can read their own enrollments
DROP POLICY IF EXISTS "users_read_own_enrollments" ON public.coaching_enrollments;
CREATE POLICY "users_read_own_enrollments" ON public.coaching_enrollments
  FOR SELECT USING (auth.uid() = user_id);

-- Users can update their own enrollments (coach_config, etc.)
DROP POLICY IF EXISTS "users_update_own_enrollments" ON public.coaching_enrollments;
CREATE POLICY "users_update_own_enrollments" ON public.coaching_enrollments
  FOR UPDATE USING (auth.uid() = user_id);

-- Platform owners can read all enrollments
DROP POLICY IF EXISTS "owners_read_all_enrollments" ON public.coaching_enrollments;
CREATE POLICY "owners_read_all_enrollments" ON public.coaching_enrollments
  FOR SELECT USING (
    public.has_academy_role(auth.uid(), 'platform_owner')
  );

-- Sponsors can read enrollments they sponsor (status only, not coaching content)
DROP POLICY IF EXISTS "sponsors_read_sponsored_enrollments" ON public.coaching_enrollments;
CREATE POLICY "sponsors_read_sponsored_enrollments" ON public.coaching_enrollments
  FOR SELECT USING (auth.uid() = sponsor_user_id);

-- Admins can insert enrollments (for invitation acceptance flow)
DROP POLICY IF EXISTS "admins_insert_enrollments" ON public.coaching_enrollments;
CREATE POLICY "admins_insert_enrollments" ON public.coaching_enrollments
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    OR public.has_academy_role(auth.uid(), 'platform_owner')
    OR public.has_academy_role(auth.uid(), 'administrator')
  );

-- ---------------------------------------------------------------------------
-- 5. Cost attribution on coaching_sessions
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'coaching_sessions'
  ) THEN
    -- Add sponsor_user_id if not present
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name  = 'coaching_sessions'
        AND column_name = 'sponsor_user_id'
    ) THEN
      ALTER TABLE public.coaching_sessions
        ADD COLUMN sponsor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
    END IF;

    -- Add estimated_cost_usd if not present
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name  = 'coaching_sessions'
        AND column_name = 'estimated_cost_usd'
    ) THEN
      ALTER TABLE public.coaching_sessions
        ADD COLUMN estimated_cost_usd numeric(8,4);
    END IF;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 6. Seed roles for existing users
-- ---------------------------------------------------------------------------

-- Nitin primary (e3b904bd-cae2-4561-93e7-9cbf4e6a57d3)
INSERT INTO public.academy_user_roles (user_id, role) VALUES
  ('e3b904bd-cae2-4561-93e7-9cbf4e6a57d3', 'platform_owner'),
  ('e3b904bd-cae2-4561-93e7-9cbf4e6a57d3', 'administrator'),
  ('e3b904bd-cae2-4561-93e7-9cbf4e6a57d3', 'parent_guardian'),
  ('e3b904bd-cae2-4561-93e7-9cbf4e6a57d3', 'evaluator'),
  ('e3b904bd-cae2-4561-93e7-9cbf4e6a57d3', 'coaching_participant')
ON CONFLICT (user_id, role) DO NOTHING;

-- Nitin alt (292e0667-200d-4457-8118-1c08801131d4)
INSERT INTO public.academy_user_roles (user_id, role) VALUES
  ('292e0667-200d-4457-8118-1c08801131d4', 'platform_owner'),
  ('292e0667-200d-4457-8118-1c08801131d4', 'administrator'),
  ('292e0667-200d-4457-8118-1c08801131d4', 'coaching_participant')
ON CONFLICT (user_id, role) DO NOTHING;

-- Jigna (parent/evaluator)
INSERT INTO public.academy_user_roles (user_id, role)
SELECT id, unnest(ARRAY['parent_guardian', 'evaluator'])
FROM auth.users WHERE email = 'jigna@solanki.co'
ON CONFLICT (user_id, role) DO NOTHING;

-- Jia (learner)
INSERT INTO public.academy_user_roles (user_id, role)
SELECT id, 'learner'
FROM auth.users WHERE email = 'jia@solanki.co'
ON CONFLICT (user_id, role) DO NOTHING;

-- Dhiya (learner)
INSERT INTO public.academy_user_roles (user_id, role)
SELECT id, 'learner'
FROM auth.users WHERE email = 'dhiya@solanki.co'
ON CONFLICT (user_id, role) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 7. Seed Nitin's coaching enrollments from existing coaching_programs
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'coaching_programs'
  ) THEN
    INSERT INTO public.coaching_enrollments (user_id, program_slug, status, started_at)
    SELECT
      user_id,
      slug,
      CASE WHEN active THEN 'active' ELSE 'paused' END,
      created_at
    FROM public.coaching_programs
    WHERE user_id = 'e3b904bd-cae2-4561-93e7-9cbf4e6a57d3'
    ON CONFLICT (user_id, program_slug) DO NOTHING;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 8. Grant access to the helper function
-- ---------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.has_academy_role(uuid, text) TO authenticated;
GRANT SELECT ON public.academy_user_roles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.academy_invitations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.coaching_enrollments TO authenticated;
