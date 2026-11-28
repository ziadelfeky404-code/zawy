-- ZAWY-029 — LEARN progress records, completion rules and rollups.

BEGIN;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.progress_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed')),
  completed_at TIMESTAMPTZ,
  time_spent_seconds INTEGER NOT NULL DEFAULT 0 CHECK (time_spent_seconds >= 0),
  last_position_seconds INTEGER CHECK (last_position_seconds >= 0),
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS progress_records_student_course_idx
  ON public.progress_records (student_id, course_id);
CREATE INDEX IF NOT EXISTS progress_records_course_status_idx
  ON public.progress_records (course_id, status);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.progress_records;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.progress_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Record integrity: derived module/course and completion timestamp are trusted
-- server-side, never accepted from the client verbatim.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_progress_record()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant UUID;
  v_module UUID;
  v_course UUID;
  v_module_tenant UUID;
  v_course_tenant UUID;
BEGIN
  SELECT l.tenant_id, l.module_id, m.course_id
    INTO v_tenant, v_module, v_course
    FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
   WHERE l.id = NEW.lesson_id;

  SELECT tenant_id INTO v_module_tenant FROM public.modules WHERE id = NEW.module_id;
  SELECT tenant_id INTO v_course_tenant FROM public.courses WHERE id = NEW.course_id;

  IF v_tenant IS NULL OR v_module_tenant IS NULL OR v_course_tenant IS NULL THEN
    RAISE EXCEPTION 'progress references missing course structure';
  END IF;
  IF NEW.tenant_id <> v_tenant OR v_module_tenant <> v_tenant OR v_course_tenant <> v_tenant THEN
    RAISE EXCEPTION 'progress tenant mismatch';
  END IF;

  NEW.module_id := v_module;
  NEW.course_id := v_course;

  IF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN
    NEW.completed_at := now();
  ELSIF NEW.status <> 'completed' THEN
    NEW.completed_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_progress_record ON public.progress_records;
CREATE TRIGGER trg_validate_progress_record
  BEFORE INSERT OR UPDATE ON public.progress_records
  FOR EACH ROW EXECUTE FUNCTION public.validate_progress_record();

REVOKE ALL ON FUNCTION public.validate_progress_record() FROM PUBLIC, anon;

-- -----------------------------------------------------------------------------
-- Read scope
-- -----------------------------------------------------------------------------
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

CREATE OR REPLACE FUNCTION public.lesson_is_completed(p_lesson UUID, p_student UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.progress_records pr
     WHERE pr.lesson_id = p_lesson
       AND pr.student_id = p_student
       AND pr.status = 'completed'
  );
$$;

CREATE OR REPLACE FUNCTION public.module_progress(p_module UUID, p_student UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant UUID;
  v_total INTEGER;
  v_completed INTEGER;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.modules WHERE id = p_module;
  IF v_tenant IS NULL OR NOT public.can_read_progress(v_tenant, p_student) THEN
    RAISE EXCEPTION 'progress read forbidden';
  END IF;

  SELECT count(*) INTO v_total
    FROM public.lessons l
   WHERE l.module_id = p_module AND l.status = 'published';

  SELECT count(*) INTO v_completed
    FROM public.progress_records pr
    JOIN public.lessons l ON l.id = pr.lesson_id
   WHERE l.module_id = p_module
     AND l.status = 'published'
     AND pr.student_id = p_student
     AND pr.status = 'completed';

  RETURN jsonb_build_object(
    'moduleId', p_module,
    'completedLessons', v_completed,
    'totalLessons', v_total,
    'percent', CASE WHEN v_total = 0 THEN 100 ELSE round(v_completed * 100.0 / v_total)::INTEGER END,
    'complete', v_total = 0 OR v_completed >= v_total
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.course_progress(p_course UUID, p_student UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant UUID;
  v_total_lessons INTEGER;
  v_completed_lessons INTEGER;
  v_total_modules INTEGER;
  v_completed_modules INTEGER;
  v_modules JSONB;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.courses WHERE id = p_course;
  IF v_tenant IS NULL OR NOT public.can_read_progress(v_tenant, p_student) THEN
    RAISE EXCEPTION 'progress read forbidden';
  END IF;

  SELECT count(*) INTO v_total_lessons
    FROM public.modules m
    JOIN public.lessons l ON l.module_id = m.id
   WHERE m.course_id = p_course
     AND m.status = 'published'
     AND l.status = 'published';

  SELECT count(*) INTO v_completed_lessons
    FROM public.modules m
    JOIN public.lessons l ON l.module_id = m.id
    JOIN public.progress_records pr ON pr.lesson_id = l.id AND pr.student_id = p_student
   WHERE m.course_id = p_course
     AND m.status = 'published'
     AND l.status = 'published'
     AND pr.status = 'completed';

  SELECT count(*) INTO v_total_modules
    FROM public.modules m
   WHERE m.course_id = p_course AND m.status = 'published';

  SELECT count(*) INTO v_completed_modules
    FROM public.modules m
   WHERE m.course_id = p_course
     AND m.status = 'published'
     AND (
       SELECT (public.module_progress(m.id, p_student)->>'complete')::BOOLEAN
     );

  SELECT COALESCE(
    jsonb_agg(public.module_progress(m.id, p_student) ORDER BY m.position, m.created_at),
    '[]'::JSONB
  ) INTO v_modules
    FROM public.modules m
   WHERE m.course_id = p_course AND m.status = 'published';

  RETURN jsonb_build_object(
    'courseId', p_course,
    'studentId', p_student,
    'completedLessons', v_completed_lessons,
    'totalLessons', v_total_lessons,
    'completedModules', v_completed_modules,
    'totalModules', v_total_modules,
    'percent', CASE WHEN v_total_lessons = 0 THEN 100 ELSE round(v_completed_lessons * 100.0 / v_total_lessons)::INTEGER END,
    'complete', v_total_lessons = 0 OR v_completed_lessons >= v_total_lessons,
    'modules', v_modules
  );
END;
$$;

REVOKE ALL ON FUNCTION public.can_read_progress(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lesson_is_completed(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.module_progress(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.course_progress(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_progress(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lesson_is_completed(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.module_progress(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.course_progress(UUID, UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- Permissions and RLS
-- -----------------------------------------------------------------------------
INSERT INTO public.permissions (code, module, description) VALUES
  ('progress:read', 'LEARN', 'Read own or scoped learning progress'),
  ('progress:write', 'LEARN', 'Record learning progress')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin', 'teacher')
   AND p.code IN ('progress:read', 'progress:write')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code = 'student'
   AND p.code IN ('progress:read', 'progress:write')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('parent', 'specialist')
   AND p.code = 'progress:read'
ON CONFLICT DO NOTHING;

ALTER TABLE public.progress_records ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.progress_records FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.progress_records TO authenticated;

DROP POLICY IF EXISTS "Authorized users can read progress" ON public.progress_records;
CREATE POLICY "Authorized users can read progress" ON public.progress_records
  FOR SELECT TO authenticated
  USING (public.can_read_progress(tenant_id, student_id));

DROP POLICY IF EXISTS "Students can record own progress" ON public.progress_records;
CREATE POLICY "Students can record own progress" ON public.progress_records
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid() AND
    public.has_tenant_permission(tenant_id, 'progress:write')
  );

DROP POLICY IF EXISTS "Students can update own progress" ON public.progress_records;
CREATE POLICY "Students can update own progress" ON public.progress_records
  FOR UPDATE TO authenticated
  USING (
    student_id = auth.uid() OR
    public.is_platform_admin() OR
    public.is_tenant_admin(tenant_id)
  )
  WITH CHECK (
    student_id = auth.uid() OR
    public.is_platform_admin() OR
    public.is_tenant_admin(tenant_id)
  );

COMMIT;

-- Rollback note:
--   Restore ZAWY-027 course read policies before dropping rollup functions.
--   Progress history is learning evidence; never remove it without approval.
