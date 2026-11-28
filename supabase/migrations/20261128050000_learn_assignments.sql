-- ZAWY-028 — LEARN assignments, private submissions and teacher review.

BEGIN;

-- -----------------------------------------------------------------------------
-- Storage bucket for learner submissions
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'learn-submissions',
  'learn-submissions',
  false,
  52428800,
  ARRAY[
    'text/plain', 'text/markdown', 'application/pdf',
    'image/png', 'image/jpeg', 'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id UUID REFERENCES public.lessons(id) ON DELETE SET NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  instructions TEXT,
  due_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  text_answer TEXT,
  storage_path TEXT,
  mime_type TEXT,
  file_size INTEGER,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'submitted', 'reviewed', 'returned')),
  submitted_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  feedback TEXT,
  score NUMERIC(6, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id),
  UNIQUE (storage_path)
);

CREATE INDEX IF NOT EXISTS assignments_class_due_idx
  ON public.assignments (class_id, due_at);
CREATE INDEX IF NOT EXISTS submissions_assignment_status_idx
  ON public.submissions (assignment_id, status);
CREATE INDEX IF NOT EXISTS submissions_student_status_idx
  ON public.submissions (student_id, status);

DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY['assignments', 'submissions']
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
-- Scope helpers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_access_assignment(p_assignment UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.assignments a
     WHERE a.id = p_assignment
       AND (
         public.is_platform_admin() OR
         (
           public.has_tenant_permission(a.tenant_id, 'assignment:read') AND
           (
             public.is_tenant_admin(a.tenant_id) OR
             (a.class_id IS NOT NULL AND public.can_access_class(a.tenant_id, a.class_id)) OR
             EXISTS (
               SELECT 1
                 FROM public.enrollments e
                WHERE e.course_id = a.course_id
                  AND e.student_id = auth.uid()
                  AND e.status = 'active'
             )
           )
         )
       )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_submission(p_submission UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.submissions s
     WHERE s.id = p_submission
       AND (
         s.student_id = auth.uid() OR
         public.is_platform_admin() OR
         public.is_tenant_admin(s.tenant_id) OR
         (s.class_id IS NOT NULL AND public.can_access_class(s.tenant_id, s.class_id))
       )
  );
$$;

CREATE OR REPLACE FUNCTION public.submission_path_tenant(object_name TEXT)
RETURNS UUID
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN split_part(object_name, '/', 1) ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    THEN split_part(object_name, '/', 1)::UUID
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.submission_path_assignment(object_name TEXT)
RETURNS UUID
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN split_part(object_name, '/', 2) ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    THEN split_part(object_name, '/', 2)::UUID
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.submission_path_student(object_name TEXT)
RETURNS UUID
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN split_part(object_name, '/', 3) ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    THEN split_part(object_name, '/', 3)::UUID
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION public.can_access_assignment(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_submission(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submission_path_tenant(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submission_path_assignment(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submission_path_student(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_assignment(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_submission(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submission_path_tenant(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submission_path_assignment(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submission_path_student(TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- Permissions
-- -----------------------------------------------------------------------------
INSERT INTO public.permissions (code, module, description) VALUES
  ('assignment:read', 'LEARN', 'Read assignments within scope'),
  ('assignment:write', 'LEARN', 'Create and review assignments'),
  ('submission:write', 'LEARN', 'Submit own assignment work')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin', 'teacher')
   AND p.code IN ('assignment:read', 'assignment:write', 'submission:write')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('student', 'parent')
   AND p.code IN ('assignment:read', 'submission:write')
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.assignments FROM anon;
REVOKE ALL ON public.submissions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.submissions TO authenticated;

DROP POLICY IF EXISTS "Authorized users can read assignments" ON public.assignments;
CREATE POLICY "Authorized users can read assignments" ON public.assignments
  FOR SELECT TO authenticated
  USING (public.can_access_assignment(id));

DROP POLICY IF EXISTS "Scoped teachers can manage assignments" ON public.assignments;
CREATE POLICY "Scoped teachers can manage assignments" ON public.assignments
  FOR ALL TO authenticated
  USING (
    public.is_platform_admin() OR
    (
      public.has_tenant_permission(tenant_id, 'assignment:write') AND
      (class_id IS NULL OR public.can_access_class(tenant_id, class_id))
    )
  )
  WITH CHECK (
    public.is_platform_admin() OR
    (
      public.has_tenant_permission(tenant_id, 'assignment:write') AND
      (class_id IS NULL OR public.can_access_class(tenant_id, class_id))
    )
  );

DROP POLICY IF EXISTS "Authorized users can read submissions" ON public.submissions;
CREATE POLICY "Authorized users can read submissions" ON public.submissions
  FOR SELECT TO authenticated
  USING (public.can_access_submission(id));

DROP POLICY IF EXISTS "Students can create own submissions" ON public.submissions;
CREATE POLICY "Students can create own submissions" ON public.submissions
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid() AND
    public.has_tenant_permission(tenant_id, 'submission:write') AND
    public.can_access_assignment(assignment_id)
  );

DROP POLICY IF EXISTS "Owners or reviewers can update submissions" ON public.submissions;
CREATE POLICY "Owners or reviewers can update submissions" ON public.submissions
  FOR UPDATE TO authenticated
  USING (
    student_id = auth.uid() OR
    public.is_tenant_admin(tenant_id) OR
    (class_id IS NOT NULL AND public.can_access_class(tenant_id, class_id)) OR
    public.is_platform_admin()
  )
  WITH CHECK (
    student_id = auth.uid() OR
    public.is_tenant_admin(tenant_id) OR
    (class_id IS NOT NULL AND public.can_access_class(tenant_id, class_id)) OR
    public.is_platform_admin()
  );

-- -----------------------------------------------------------------------------
-- RLS: private submission objects. Paths are tenant/assignment/student/file.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authorized users can read submission files" ON storage.objects;
CREATE POLICY "Authorized users can read submission files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'learn-submissions' AND
    (
      public.submission_path_student(name) = auth.uid() OR
      public.is_platform_admin() OR
      public.is_tenant_admin(public.submission_path_tenant(name)) OR
      (
        public.submission_path_assignment(name) IS NOT NULL AND
        public.can_access_assignment(public.submission_path_assignment(name)) AND
        EXISTS (
          SELECT 1
            FROM public.submissions s
           WHERE s.storage_path = name
             AND (s.class_id IS NULL OR public.can_access_class(s.tenant_id, s.class_id))
        )
      )
    )
  );

DROP POLICY IF EXISTS "Students can upload own submission files" ON storage.objects;
CREATE POLICY "Students can upload own submission files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'learn-submissions' AND
    public.submission_path_student(name) = auth.uid() AND
    public.submission_path_assignment(name) IS NOT NULL AND
    public.can_access_assignment(public.submission_path_assignment(name))
  );

DROP POLICY IF EXISTS "Owners can replace own submission files" ON storage.objects;
CREATE POLICY "Owners can replace own submission files" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'learn-submissions' AND
    public.submission_path_student(name) = auth.uid()
  )
  WITH CHECK (
    bucket_id = 'learn-submissions' AND
    public.submission_path_student(name) = auth.uid()
  );

DROP POLICY IF EXISTS "Owners can delete own submission files" ON storage.objects;
CREATE POLICY "Owners can delete own submission files" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'learn-submissions' AND
    public.submission_path_student(name) = auth.uid()
  );

COMMIT;

-- Rollback note:
--   Drop storage policies and submission tables before removing assignment
--   history. Never roll back after reviewed submissions exist without approval.
