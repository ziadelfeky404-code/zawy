-- ZAWY-025 — LEARN course structure: courses, localizations, modules and
-- lessons with tenant-aware RLS. Applies after 20261128010000_core_identity.sql.

BEGIN;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  locale TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'en')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, slug)
);

CREATE TABLE IF NOT EXISTS public.course_localizations (
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ar', 'en')),
  title TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (course_id, locale)
);

CREATE TABLE IF NOT EXISTS public.modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  position INTEGER NOT NULL CHECK (position > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (course_id, position)
);

CREATE TABLE IF NOT EXISTS public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content_ref TEXT,
  media_ref TEXT,
  position INTEGER NOT NULL CHECK (position > 0),
  duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  accessibility_metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (module_id, position)
);

CREATE INDEX IF NOT EXISTS courses_tenant_status_idx
  ON public.courses (tenant_id, status);
CREATE INDEX IF NOT EXISTS courses_owner_idx
  ON public.courses (owner_user_id);
CREATE INDEX IF NOT EXISTS modules_course_position_idx
  ON public.modules (course_id, position);
CREATE INDEX IF NOT EXISTS lessons_module_position_idx
  ON public.lessons (module_id, position);

-- -----------------------------------------------------------------------------
-- updated_at automation
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'courses', 'course_localizations', 'modules', 'lessons'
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
-- Tenant lookup helpers keep child-table policies consistent with the parent.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.course_tenant_id(p_course UUID)
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT tenant_id FROM public.courses WHERE id = p_course;
$$;

CREATE OR REPLACE FUNCTION public.module_tenant_id(p_module UUID)
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT tenant_id FROM public.modules WHERE id = p_module;
$$;

CREATE OR REPLACE FUNCTION public.lesson_tenant_id(p_lesson UUID)
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT tenant_id FROM public.lessons WHERE id = p_lesson;
$$;

REVOKE ALL ON FUNCTION public.course_tenant_id(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.module_tenant_id(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lesson_tenant_id(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.course_tenant_id(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.module_tenant_id(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lesson_tenant_id(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_localizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.courses FROM anon;
REVOKE ALL ON public.course_localizations FROM anon;
REVOKE ALL ON public.modules FROM anon;
REVOKE ALL ON public.lessons FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_localizations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.modules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lessons TO authenticated;

-- -----------------------------------------------------------------------------
-- Permissions
-- -----------------------------------------------------------------------------
INSERT INTO public.permissions (code, module, description) VALUES
  ('course:read', 'LEARN', 'Read courses within enrollment or role scope'),
  ('course:write', 'LEARN', 'Create and modify courses'),
  ('lesson:write', 'LEARN', 'Create and modify lessons')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin', 'teacher')
   AND p.code IN ('course:read', 'course:write', 'lesson:write')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('student', 'parent', 'specialist')
   AND p.code = 'course:read'
ON CONFLICT DO NOTHING;

DROP POLICY IF EXISTS "Members can read courses" ON public.courses;
CREATE POLICY "Members can read courses" ON public.courses
  FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR public.has_tenant_membership(tenant_id));

DROP POLICY IF EXISTS "Course writers can manage courses" ON public.courses;
CREATE POLICY "Course writers can manage courses" ON public.courses
  FOR ALL TO authenticated
  USING (
    public.is_platform_admin() OR
    public.has_tenant_permission(tenant_id, 'course:write')
  )
  WITH CHECK (
    public.is_platform_admin() OR
    public.has_tenant_permission(tenant_id, 'course:write')
  );

DROP POLICY IF EXISTS "Members can read course localizations" ON public.course_localizations;
CREATE POLICY "Members can read course localizations" ON public.course_localizations
  FOR SELECT TO authenticated
  USING (
    public.is_platform_admin() OR
    public.has_tenant_membership(public.course_tenant_id(course_id))
  );

DROP POLICY IF EXISTS "Course writers can manage localizations" ON public.course_localizations;
CREATE POLICY "Course writers can manage localizations" ON public.course_localizations
  FOR ALL TO authenticated
  USING (
    public.is_platform_admin() OR
    public.has_tenant_permission(public.course_tenant_id(course_id), 'course:write')
  )
  WITH CHECK (
    public.is_platform_admin() OR
    public.has_tenant_permission(public.course_tenant_id(course_id), 'course:write')
  );

DROP POLICY IF EXISTS "Members can read modules" ON public.modules;
CREATE POLICY "Members can read modules" ON public.modules
  FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR public.has_tenant_membership(tenant_id));

DROP POLICY IF EXISTS "Course writers can manage modules" ON public.modules;
CREATE POLICY "Course writers can manage modules" ON public.modules
  FOR ALL TO authenticated
  USING (
    public.is_platform_admin() OR
    public.has_tenant_permission(tenant_id, 'course:write')
  )
  WITH CHECK (
    tenant_id = public.course_tenant_id(course_id) AND
    (
      public.is_platform_admin() OR
      public.has_tenant_permission(tenant_id, 'course:write')
    )
  );

DROP POLICY IF EXISTS "Members can read lessons" ON public.lessons;
CREATE POLICY "Members can read lessons" ON public.lessons
  FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR public.has_tenant_membership(tenant_id));

DROP POLICY IF EXISTS "Lesson writers can manage lessons" ON public.lessons;
CREATE POLICY "Lesson writers can manage lessons" ON public.lessons
  FOR ALL TO authenticated
  USING (
    public.is_platform_admin() OR
    public.has_tenant_permission(tenant_id, 'lesson:write')
  )
  WITH CHECK (
    tenant_id = public.module_tenant_id(module_id) AND
    (
      public.is_platform_admin() OR
      public.has_tenant_permission(tenant_id, 'lesson:write')
    )
  );

COMMIT;

-- Rollback note:
--   Drop lesson/module/localization/course policies first, then drop functions
--   and tables in reverse dependency order. Do not roll back once real course
--   content exists without an approved forward-fix migration.
