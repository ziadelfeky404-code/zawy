-- ZAWY-043 — SPECIALIST governance records: minimized student profiles,
-- guardian relationships, consent records and privacy requests.
--
-- AC-PRIV-03: this schema deliberately contains NO medical diagnosis fields or
-- claims. Educational support context only. AC-GOV-05 / AC-PRIV-05: collection
-- of child or disability-related data must not begin until legal sign-off.

BEGIN;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  grade_level TEXT,
  locale TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'en')),
  timezone TEXT NOT NULL DEFAULT 'Africa/Cairo',
  educational_context TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.guardians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  relationship TEXT NOT NULL
    CHECK (relationship IN ('parent', 'legal_guardian', 'caregiver')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.student_guardians (
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  guardian_id UUID NOT NULL REFERENCES public.guardians(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  can_view_progress BOOLEAN NOT NULL DEFAULT true,
  can_view_consent BOOLEAN NOT NULL DEFAULT true,
  can_message BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, guardian_id)
);

CREATE TABLE IF NOT EXISTS public.consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  guardian_id UUID REFERENCES public.guardians(id) ON DELETE SET NULL,
  purpose TEXT NOT NULL,
  purpose_version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'granted', 'withdrawn')),
  granted_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.privacy_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  subject_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_type TEXT NOT NULL CHECK (request_type IN ('export', 'deletion')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_review', 'completed', 'rejected')),
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS student_profiles_tenant_status_idx
  ON public.student_profiles (tenant_id, status);
CREATE INDEX IF NOT EXISTS guardians_tenant_user_idx
  ON public.guardians (tenant_id, user_id);
CREATE INDEX IF NOT EXISTS student_guardians_guardian_idx
  ON public.student_guardians (guardian_id, tenant_id);
CREATE INDEX IF NOT EXISTS consent_records_student_idx
  ON public.consent_records (student_id, status);
CREATE INDEX IF NOT EXISTS privacy_requests_status_idx
  ON public.privacy_requests (status, created_at DESC);

DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'student_profiles', 'guardians', 'consent_records', 'privacy_requests'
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
-- Scope helpers. Every read is relationship-scoped.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_linked_guardian(p_student UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.student_guardians sg
      JOIN public.guardians g ON g.id = sg.guardian_id
     WHERE sg.student_id = p_student
       AND g.user_id = auth.uid()
       AND g.is_active
  );
$$;

CREATE OR REPLACE FUNCTION public.can_view_student(p_tenant UUID, p_student UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT
    auth.uid() = p_student OR
    public.is_tenant_admin(p_tenant) OR
    public.is_linked_guardian(p_student) OR
    EXISTS (
      SELECT 1
        FROM public.enrollments e
       WHERE e.student_id = p_student
         AND e.tenant_id = p_tenant
         AND e.status = 'active'
         AND e.class_id IS NOT NULL
         AND public.can_access_class(p_tenant, e.class_id)
    );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_governance(p_tenant UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT public.is_tenant_admin(p_tenant)
      OR public.has_tenant_permission(p_tenant, 'governance:write');
$$;

CREATE OR REPLACE FUNCTION public.guardian_can_view(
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
  SELECT EXISTS (
    SELECT 1
      FROM public.student_guardians sg
      JOIN public.guardians g ON g.id = sg.guardian_id
     WHERE sg.student_id = p_student
       AND sg.tenant_id = p_tenant
       AND g.user_id = auth.uid()
       AND g.is_active
       AND CASE p_area
             WHEN 'progress' THEN sg.can_view_progress
             WHEN 'consent' THEN sg.can_view_consent
             WHEN 'message' THEN sg.can_message
             ELSE false
           END
  );
$$;

REVOKE ALL ON FUNCTION public.is_linked_guardian(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_view_student(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_manage_governance(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.guardian_can_view(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_linked_guardian(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_student(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_governance(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.guardian_can_view(UUID, UUID, TEXT) TO authenticated;

-- Refine existing read scopes so a linked guardian can see only the child's
-- progress, respecting the per-link can_view_progress capability.
CREATE OR REPLACE FUNCTION public.can_read_progress(p_tenant UUID, p_student UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT
    public.is_platform_admin() OR
    public.is_tenant_admin(p_tenant) OR
    auth.uid() = p_student OR
    public.guardian_can_view(p_tenant, p_student, 'progress') OR
    EXISTS (
      SELECT 1
        FROM public.enrollments e
        JOIN public.classes c ON c.id = e.class_id
       WHERE e.tenant_id = p_tenant
         AND e.student_id = p_student
         AND e.status = 'active'
         AND c.teacher_id = auth.uid()
    );
$$;

DROP POLICY IF EXISTS "Authorized users can read enrollments" ON public.enrollments;
CREATE POLICY "Authorized users can read enrollments" ON public.enrollments
  FOR SELECT TO authenticated
  USING (
    public.is_platform_admin() OR
    student_id = auth.uid() OR
    public.is_tenant_admin(tenant_id) OR
    public.guardian_can_view(tenant_id, student_id, 'progress') OR
    (class_id IS NOT NULL AND public.can_access_class(tenant_id, class_id))
  );

-- -----------------------------------------------------------------------------
-- Permissions
-- -----------------------------------------------------------------------------
INSERT INTO public.permissions (code, module, description) VALUES
  ('governance:write', 'SPECIALIST', 'Manage student profiles and guardian links'),
  ('consent:write', 'SPECIALIST', 'Record and withdraw consent'),
  ('privacy:write', 'SPECIALIST', 'Resolve privacy requests'),
  ('student:read', 'LEARN', 'Read scoped student records')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE p.code IN ('governance:write', 'consent:write', 'privacy:write', 'student:read')
   AND r.code IN ('owner', 'org_admin')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE p.code = 'student:read'
   AND r.code IN ('teacher', 'specialist')
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.student_profiles FROM anon;
REVOKE ALL ON public.guardians FROM anon;
REVOKE ALL ON public.student_guardians FROM anon;
REVOKE ALL ON public.consent_records FROM anon;
REVOKE ALL ON public.privacy_requests FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.student_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.guardians TO authenticated;
GRANT SELECT ON public.student_guardians TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.consent_records TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.privacy_requests TO authenticated;

DROP POLICY IF EXISTS "Scoped users can read student profiles" ON public.student_profiles;
CREATE POLICY "Scoped users can read student profiles" ON public.student_profiles
  FOR SELECT TO authenticated
  USING (public.can_view_student(tenant_id, student_id));

DROP POLICY IF EXISTS "Students can manage own profile" ON public.student_profiles;
CREATE POLICY "Students can manage own profile" ON public.student_profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid() AND
    public.has_tenant_membership(tenant_id)
  );

DROP POLICY IF EXISTS "Students can update own profile" ON public.student_profiles;
CREATE POLICY "Students can update own profile" ON public.student_profiles
  FOR UPDATE TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Governance admins can update student profiles" ON public.student_profiles;
CREATE POLICY "Governance admins can update student profiles" ON public.student_profiles
  FOR UPDATE TO authenticated
  USING (public.can_manage_governance(tenant_id))
  WITH CHECK (public.can_manage_governance(tenant_id));

DROP POLICY IF EXISTS "Governance admins manage guardians" ON public.guardians;
CREATE POLICY "Governance admins manage guardians" ON public.guardians
  FOR ALL TO authenticated
  USING (public.can_manage_governance(tenant_id))
  WITH CHECK (public.can_manage_governance(tenant_id));

DROP POLICY IF EXISTS "Users can read own guardian record" ON public.guardians;
CREATE POLICY "Users can read own guardian record" ON public.guardians
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Scoped users can read guardian links" ON public.student_guardians;
CREATE POLICY "Scoped users can read guardian links" ON public.student_guardians
  FOR SELECT TO authenticated
  USING (
    public.can_view_student(tenant_id, student_id) OR
    EXISTS (
      SELECT 1 FROM public.guardians g
       WHERE g.id = guardian_id AND g.user_id = auth.uid() AND g.is_active
    )
  );

DROP POLICY IF EXISTS "Governance admins manage guardian links" ON public.student_guardians;
CREATE POLICY "Governance admins manage guardian links" ON public.student_guardians
  FOR ALL TO authenticated
  USING (public.can_manage_governance(tenant_id))
  WITH CHECK (public.can_manage_governance(tenant_id));

DROP POLICY IF EXISTS "Scoped users can read consent" ON public.consent_records;
CREATE POLICY "Scoped users can read consent" ON public.consent_records
  FOR SELECT TO authenticated
  USING (public.can_view_student(tenant_id, student_id));

DROP POLICY IF EXISTS "Consent admins manage consent" ON public.consent_records;
CREATE POLICY "Consent admins manage consent" ON public.consent_records
  FOR ALL TO authenticated
  USING (
    public.is_tenant_admin(tenant_id) OR
    public.has_tenant_permission(tenant_id, 'consent:write')
  )
  WITH CHECK (
    public.is_tenant_admin(tenant_id) OR
    public.has_tenant_permission(tenant_id, 'consent:write')
  );

DROP POLICY IF EXISTS "Users can read own privacy requests" ON public.privacy_requests;
CREATE POLICY "Users can read own privacy requests" ON public.privacy_requests
  FOR SELECT TO authenticated
  USING (
    subject_user_id = auth.uid() OR
    public.is_tenant_admin(tenant_id)
  );

DROP POLICY IF EXISTS "Users can create own privacy requests" ON public.privacy_requests;
CREATE POLICY "Users can create own privacy requests" ON public.privacy_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    subject_user_id = auth.uid() AND
    requested_by = auth.uid() AND
    status = 'pending'
  );

DROP POLICY IF EXISTS "Privacy admins resolve requests" ON public.privacy_requests;
CREATE POLICY "Privacy admins resolve requests" ON public.privacy_requests
  FOR UPDATE TO authenticated
  USING (public.is_tenant_admin(tenant_id) OR public.has_tenant_permission(tenant_id, 'privacy:write'))
  WITH CHECK (public.is_tenant_admin(tenant_id) OR public.has_tenant_permission(tenant_id, 'privacy:write'));

COMMIT;

-- Rollback note: drop privacy_requests, consent_records, student_guardians,
-- guardians and student_profiles together. Governance records are retained
-- under the privacy retention policy until an authorized deletion is resolved.
