-- ZAWY-027 — LEARN enrollment: classes, enrollments, teacher class scope and
-- student-visible courses. Refines the coarse read policies from ZAWY-025.

BEGIN;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (course_id, student_id)
);

CREATE INDEX IF NOT EXISTS classes_tenant_teacher_idx
  ON public.classes (tenant_id, teacher_id);
CREATE INDEX IF NOT EXISTS enrollments_student_status_idx
  ON public.enrollments (student_id, status);
CREATE INDEX IF NOT EXISTS enrollments_class_status_idx
  ON public.enrollments (class_id, status);

DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY['classes', 'enrollments']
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
CREATE OR REPLACE FUNCTION public.can_access_class(p_tenant UUID, p_class UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.classes c
     WHERE c.id = p_class
       AND c.tenant_id = p_tenant
       AND (
         c.teacher_id = auth.uid() OR
         (
           public.is_tenant_admin(p_tenant) AND
           public.can_access_branch(p_tenant, c.branch_id)
         )
       )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_enrolled_in_class(p_class UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.enrollments e
     WHERE e.class_id = p_class
       AND e.student_id = auth.uid()
       AND e.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_published_course(p_course UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.courses c
     WHERE c.id = p_course
       AND c.status = 'published'
  );
$$;

CREATE OR REPLACE FUNCTION public.can_read_course(p_course UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.courses c
     WHERE c.id = p_course
       AND (
         public.has_tenant_permission(c.tenant_id, 'course:read') OR
         public.is_platform_admin() OR
         EXISTS (
           SELECT 1
             FROM public.enrollments e
            WHERE e.course_id = c.id
              AND e.student_id = auth.uid()
              AND e.status = 'active'
         )
       )
  );
$$;

CREATE OR REPLACE FUNCTION public.course_id_for_lesson(p_lesson UUID)
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT m.course_id
    FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
   WHERE l.id = p_lesson;
$$;

REVOKE ALL ON FUNCTION public.can_access_class(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_enrolled_in_class(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_published_course(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_read_course(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.course_id_for_lesson(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_class(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_enrolled_in_class(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_published_course(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_read_course(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.course_id_for_lesson(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- Permissions
-- -----------------------------------------------------------------------------
INSERT INTO public.permissions (code, module, description) VALUES
  ('class:read', 'LEARN', 'Read classes within branch scope'),
  ('class:write', 'LEARN', 'Create or modify classes within branch scope'),
  ('enrollment:read', 'LEARN', 'Read enrollments'),
  ('enrollment:write', 'LEARN', 'Enroll students')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin')
   AND p.code IN ('class:read', 'class:write', 'enrollment:read', 'enrollment:write')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code = 'teacher'
   AND p.code IN ('class:read', 'class:write', 'enrollment:read', 'enrollment:write')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('student', 'parent')
   AND p.code = 'enrollment:read'
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- RLS: classes and enrollments
-- -----------------------------------------------------------------------------
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.classes FROM anon;
REVOKE ALL ON public.enrollments FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enrollments TO authenticated;

DROP POLICY IF EXISTS "Authorized users can read classes" ON public.classes;
CREATE POLICY "Authorized users can read classes" ON public.classes
  FOR SELECT TO authenticated
  USING (
    public.is_platform_admin() OR
    public.can_access_class(tenant_id, id) OR
    public.is_enrolled_in_class(id)
  );

DROP POLICY IF EXISTS "Scoped teachers can manage classes" ON public.classes;
CREATE POLICY "Scoped teachers can manage classes" ON public.classes
  FOR ALL TO authenticated
  USING (
    public.is_platform_admin() OR
    (
      public.has_tenant_permission(tenant_id, 'class:write') AND
      public.can_access_class(tenant_id, id)
    )
  )
  WITH CHECK (
    public.is_platform_admin() OR
    (
      public.has_tenant_permission(tenant_id, 'class:write') AND
      (
        teacher_id = auth.uid() OR
        (
          public.is_tenant_admin(tenant_id) AND
          public.can_access_branch(tenant_id, branch_id)
        )
      )
    )
  );

DROP POLICY IF EXISTS "Authorized users can read enrollments" ON public.enrollments;
CREATE POLICY "Authorized users can read enrollments" ON public.enrollments
  FOR SELECT TO authenticated
  USING (
    public.is_platform_admin() OR
    student_id = auth.uid() OR
    public.is_tenant_admin(tenant_id) OR
    (class_id IS NOT NULL AND public.can_access_class(tenant_id, class_id))
  );

DROP POLICY IF EXISTS "Authorized users can write enrollments" ON public.enrollments;
CREATE POLICY "Authorized users can write enrollments" ON public.enrollments
  FOR ALL TO authenticated
  USING (
    public.is_platform_admin() OR
    public.is_tenant_admin(tenant_id) OR
    (class_id IS NOT NULL AND public.can_access_class(tenant_id, class_id))
  )
  WITH CHECK (
    public.is_platform_admin() OR
    public.is_tenant_admin(tenant_id) OR
    (
      public.has_tenant_permission(tenant_id, 'enrollment:write') AND
      class_id IS NOT NULL AND
      public.can_access_class(tenant_id, class_id)
    ) OR
    (
      student_id = auth.uid() AND
      class_id IS NULL AND
      public.is_published_course(course_id)
    )
  );

-- -----------------------------------------------------------------------------
-- Refine course structure reads to respect enrollment.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Members can read courses" ON public.courses;
CREATE POLICY "Members can read courses" ON public.courses
  FOR SELECT TO authenticated
  USING (public.can_read_course(id));

DROP POLICY IF EXISTS "Members can read course localizations" ON public.course_localizations;
CREATE POLICY "Members can read course localizations" ON public.course_localizations
  FOR SELECT TO authenticated
  USING (public.can_read_course(course_id));

DROP POLICY IF EXISTS "Members can read modules" ON public.modules;
CREATE POLICY "Members can read modules" ON public.modules
  FOR SELECT TO authenticated
  USING (public.can_read_course(course_id));

DROP POLICY IF EXISTS "Members can read lessons" ON public.lessons;
CREATE POLICY "Members can read lessons" ON public.lessons
  FOR SELECT TO authenticated
  USING (
    public.is_platform_admin() OR
    public.can_read_course(public.course_id_for_lesson(id))
  );

COMMIT;

-- Rollback note:
--   Restore the ZAWY-025 read policies before dropping enrollment tables and
--   helper functions. Do not remove enrollment history without legal review.
