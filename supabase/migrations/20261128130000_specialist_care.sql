-- ZAWY-044 — limited SPECIALIST care records.
--
-- AC-PRIV-03 / FR-SPEC-004: there are no medical diagnosis fields, and no
-- clinical conclusions are stored. Records are educational observations,
-- goals and interventions only. Every specialist read and write requires an
-- unexpired, relationship-scoped grant; tenant admins retain oversight.
-- FR-SPEC-003 (versioned IEP documents) stays post-MVP and is not built here.

BEGIN;

CREATE TABLE IF NOT EXISTS public.specialist_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  specialist_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  can_view_profile BOOLEAN NOT NULL DEFAULT true,
  can_write_notes BOOLEAN NOT NULL DEFAULT true,
  can_write_goals BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT specialist_grants_expiry CHECK (expires_at > created_at),
  UNIQUE (tenant_id, student_id, specialist_id)
);

CREATE TABLE IF NOT EXISTS public.learning_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  grant_id UUID NOT NULL REFERENCES public.specialist_grants(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  description TEXT,
  target_date DATE,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'achieved', 'closed')),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT learning_goals_no_diagnosis CHECK (
    description IS NULL OR description !~* '(diagnos|adhd|autis|dyslexi|depress|psychos|medicat|prescri|تشخيص|اضطراب|توحد|اكتئاب|مريض)'
  )
);

CREATE TABLE IF NOT EXISTS public.goal_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  goal_id UUID NOT NULL REFERENCES public.learning_goals(id) ON DELETE CASCADE,
  recorded_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('on_track', 'at_risk', 'achieved')),
  percent INTEGER NOT NULL CHECK (percent BETWEEN 0 AND 100),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT goal_progress_no_diagnosis CHECK (
    note IS NULL OR note !~* '(diagnos|adhd|autis|dyslexi|depress|psychos|medicat|prescri|تشخيص|اضطراب|توحد|اكتئاب|مريض)'
  )
);

CREATE TABLE IF NOT EXISTS public.specialist_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  grant_id UUID NOT NULL REFERENCES public.specialist_grants(id) ON DELETE RESTRICT,
  observation TEXT NOT NULL CHECK (char_length(observation) BETWEEN 3 AND 4000),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT specialist_notes_no_diagnosis CHECK (
    observation !~* '(diagnos|adhd|autis|dyslexi|depress|psychos|medicat|prescri|تشخيص|اضطراب|توحد|اكتئاب|مريض)'
  )
);

CREATE TABLE IF NOT EXISTS public.interventions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  grant_id UUID NOT NULL REFERENCES public.specialist_grants(id) ON DELETE RESTRICT,
  intervention_type TEXT NOT NULL CHECK (
    intervention_type IN ('instructional', 'accessibility', 'behavioral_support', 'family_support')
  ),
  description TEXT NOT NULL CHECK (char_length(description) BETWEEN 3 AND 4000),
  status TEXT NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'active', 'completed', 'stopped')),
  start_date DATE,
  end_date DATE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT interventions_date_order CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  CONSTRAINT interventions_no_diagnosis CHECK (
    description !~* '(diagnos|adhd|autis|dyslexi|depress|psychos|medicat|prescri|تشخيص|اضطراب|توحد|اكتئاب|مريض)'
  )
);

CREATE INDEX IF NOT EXISTS specialist_grants_student_idx
  ON public.specialist_grants (tenant_id, student_id, status, expires_at);
CREATE INDEX IF NOT EXISTS specialist_grants_specialist_idx
  ON public.specialist_grants (specialist_id, status, expires_at);
CREATE INDEX IF NOT EXISTS learning_goals_student_idx
  ON public.learning_goals (tenant_id, student_id, status);
CREATE INDEX IF NOT EXISTS goal_progress_goal_idx
  ON public.goal_progress (goal_id, created_at DESC);
CREATE INDEX IF NOT EXISTS specialist_notes_student_idx
  ON public.specialist_notes (tenant_id, student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS interventions_student_idx
  ON public.interventions (tenant_id, student_id, status);

DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'learning_goals', 'specialist_notes', 'interventions'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_set_updated_at ON public.%I', target_table
    );
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', target_table
    );
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- Expiring relationship scope. Every capability is checked at query time, so a
-- grant stops working the moment it is revoked or expires.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_specialist_grant(
  p_tenant UUID,
  p_student UUID,
  p_area TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT
    public.is_tenant_admin(p_tenant) OR
    EXISTS (
      SELECT 1
        FROM public.specialist_grants g
       WHERE g.tenant_id = p_tenant
         AND g.student_id = p_student
         AND g.specialist_id = auth.uid()
         AND g.status = 'active'
         AND g.expires_at > now()
         AND CASE p_area
               WHEN 'profile' THEN g.can_view_profile
               WHEN 'notes' THEN g.can_write_notes
               WHEN 'goals' THEN g.can_write_goals
               ELSE false
             END
    );
$$;

REVOKE ALL ON FUNCTION public.has_specialist_grant(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_specialist_grant(UUID, UUID, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- Permissions
-- -----------------------------------------------------------------------------
INSERT INTO public.permissions (code, module, description) VALUES
  ('specialist:write', 'SPECIALIST', 'Record educational goals, observations and interventions')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE p.code = 'specialist:write'
   AND r.code IN ('owner', 'org_admin', 'specialist')
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- RLS — relationship-scoped reads and writes only.
-- -----------------------------------------------------------------------------
ALTER TABLE public.specialist_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.specialist_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interventions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.specialist_grants FROM anon;
REVOKE ALL ON public.learning_goals FROM anon;
REVOKE ALL ON public.goal_progress FROM anon;
REVOKE ALL ON public.specialist_notes FROM anon;
REVOKE ALL ON public.interventions FROM anon;
GRANT SELECT ON public.specialist_grants TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.learning_goals TO authenticated;
GRANT SELECT, INSERT ON public.goal_progress TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.specialist_notes TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.interventions TO authenticated;

DROP POLICY IF EXISTS "Grant parties can read grants" ON public.specialist_grants;
CREATE POLICY "Grant parties can read grants" ON public.specialist_grants
  FOR SELECT TO authenticated
  USING (
    specialist_id = auth.uid() OR
    public.is_tenant_admin(tenant_id) OR
    public.has_tenant_permission(tenant_id, 'governance:write')
  );

DROP POLICY IF EXISTS "Governance admins manage grants" ON public.specialist_grants;
CREATE POLICY "Governance admins manage grants" ON public.specialist_grants
  FOR ALL TO authenticated
  USING (
    public.is_tenant_admin(tenant_id) OR
    public.has_tenant_permission(tenant_id, 'governance:write')
  )
  WITH CHECK (
    public.is_tenant_admin(tenant_id) OR
    public.has_tenant_permission(tenant_id, 'governance:write')
  );

DROP POLICY IF EXISTS "Granted specialists read learning goals" ON public.learning_goals;
CREATE POLICY "Granted specialists read learning goals" ON public.learning_goals
  FOR SELECT TO authenticated
  USING (public.has_specialist_grant(tenant_id, student_id, 'goals'));

DROP POLICY IF EXISTS "Granted specialists write learning goals" ON public.learning_goals;
CREATE POLICY "Granted specialists write learning goals" ON public.learning_goals
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid() AND
    public.has_specialist_grant(tenant_id, student_id, 'goals')
  );

DROP POLICY IF EXISTS "Granted specialists update learning goals" ON public.learning_goals;
CREATE POLICY "Granted specialists update learning goals" ON public.learning_goals
  FOR UPDATE TO authenticated
  USING (public.has_specialist_grant(tenant_id, student_id, 'goals'))
  WITH CHECK (public.has_specialist_grant(tenant_id, student_id, 'goals'));

DROP POLICY IF EXISTS "Granted specialists read goal progress" ON public.goal_progress;
CREATE POLICY "Granted specialists read goal progress" ON public.goal_progress
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.learning_goals g
       WHERE g.id = goal_id
         AND public.has_specialist_grant(g.tenant_id, g.student_id, 'goals')
    )
  );

DROP POLICY IF EXISTS "Granted specialists write goal progress" ON public.goal_progress;
CREATE POLICY "Granted specialists write goal progress" ON public.goal_progress
  FOR INSERT TO authenticated
  WITH CHECK (
    recorded_by = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.learning_goals g
       WHERE g.id = goal_id
         AND public.has_specialist_grant(g.tenant_id, g.student_id, 'goals')
    )
  );

DROP POLICY IF EXISTS "Granted specialists read notes" ON public.specialist_notes;
CREATE POLICY "Granted specialists read notes" ON public.specialist_notes
  FOR SELECT TO authenticated
  USING (public.has_specialist_grant(tenant_id, student_id, 'notes'));

DROP POLICY IF EXISTS "Granted specialists write notes" ON public.specialist_notes;
CREATE POLICY "Granted specialists write notes" ON public.specialist_notes
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid() AND
    public.has_specialist_grant(tenant_id, student_id, 'notes')
  );

DROP POLICY IF EXISTS "Granted specialists update notes" ON public.specialist_notes;
CREATE POLICY "Granted specialists update notes" ON public.specialist_notes
  FOR UPDATE TO authenticated
  USING (public.has_specialist_grant(tenant_id, student_id, 'notes'))
  WITH CHECK (public.has_specialist_grant(tenant_id, student_id, 'notes'));

DROP POLICY IF EXISTS "Granted specialists read interventions" ON public.interventions;
CREATE POLICY "Granted specialists read interventions" ON public.interventions
  FOR SELECT TO authenticated
  USING (public.has_specialist_grant(tenant_id, student_id, 'notes'));

DROP POLICY IF EXISTS "Granted specialists write interventions" ON public.interventions;
CREATE POLICY "Granted specialists write interventions" ON public.interventions
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid() AND
    public.has_specialist_grant(tenant_id, student_id, 'notes')
  );

DROP POLICY IF EXISTS "Granted specialists update interventions" ON public.interventions;
CREATE POLICY "Granted specialists update interventions" ON public.interventions
  FOR UPDATE TO authenticated
  USING (public.has_specialist_grant(tenant_id, student_id, 'notes'))
  WITH CHECK (public.has_specialist_grant(tenant_id, student_id, 'notes'));

COMMIT;

-- Rollback note: drop the five tables and the has_specialist_grant function,
-- then remove the specialist:write permission from role_permissions.
