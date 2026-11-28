-- ZAWY-033 — ASSESS question bank with draft/published states, options,
-- accessibility metadata and a teacher-only answer key.

BEGIN;

CREATE TABLE IF NOT EXISTS public.question_banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  bank_id UUID NOT NULL REFERENCES public.question_banks(id) ON DELETE CASCADE,
  question_type TEXT NOT NULL CHECK (
    question_type IN ('multiple_choice', 'multi_select', 'true_false', 'short_answer')
  ),
  prompt TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::JSONB,
  position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
  points NUMERIC(6, 2) NOT NULL DEFAULT 1 CHECK (points > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  accessibility_metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The answer key lives in its own table so published question reads cannot
-- disclose correct answers to learners through a broad SELECT policy.
CREATE TABLE IF NOT EXISTS public.question_answers (
  question_id UUID PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  correct_options JSONB NOT NULL DEFAULT '[]'::JSONB,
  expected_text TEXT,
  explanation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS question_banks_tenant_status_idx
  ON public.question_banks (tenant_id, status);
CREATE INDEX IF NOT EXISTS questions_bank_position_idx
  ON public.questions (bank_id, position);
CREATE INDEX IF NOT EXISTS question_answers_tenant_idx
  ON public.question_answers (tenant_id);

DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY['question_banks', 'questions', 'question_answers']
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

CREATE OR REPLACE FUNCTION public.can_access_question_bank(p_bank UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.question_banks b
     WHERE b.id = p_bank
       AND (
         public.is_platform_admin() OR
         public.has_tenant_permission(b.tenant_id, 'question:write') OR
         public.is_tenant_admin(b.tenant_id) OR
         (b.class_id IS NOT NULL AND public.can_access_class(b.tenant_id, b.class_id)) OR
         EXISTS (
           SELECT 1
             FROM public.enrollments e
            WHERE e.course_id = b.course_id
              AND e.student_id = auth.uid()
              AND e.status = 'active'
         )
       )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_question_bank(p_bank UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.question_banks b
     WHERE b.id = p_bank
       AND public.has_tenant_permission(b.tenant_id, 'question:write')
       AND (
         public.is_platform_admin() OR
         public.is_tenant_admin(b.tenant_id) OR
         b.class_id IS NULL OR
         public.can_access_class(b.tenant_id, b.class_id)
       )
  );
$$;

INSERT INTO public.permissions (code, module, description) VALUES
  ('question:read', 'ASSESS', 'Read question banks and published questions'),
  ('question:write', 'ASSESS', 'Create and modify question banks and questions')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin', 'teacher')
   AND p.code IN ('question:read', 'question:write')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('student', 'parent', 'specialist')
   AND p.code = 'question:read'
ON CONFLICT DO NOTHING;

ALTER TABLE public.question_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.question_banks FROM anon;
REVOKE ALL ON public.questions FROM anon;
REVOKE ALL ON public.question_answers FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.question_banks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.questions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.question_answers TO authenticated;

DROP POLICY IF EXISTS "Scoped users can read question banks" ON public.question_banks;
CREATE POLICY "Scoped users can read question banks" ON public.question_banks
  FOR SELECT TO authenticated
  USING (
    public.can_access_question_bank(id) AND
    public.has_tenant_permission(tenant_id, 'question:read')
  );

DROP POLICY IF EXISTS "Teachers can manage question banks" ON public.question_banks;
CREATE POLICY "Teachers can manage question banks" ON public.question_banks
  FOR ALL TO authenticated
  USING (public.can_manage_question_bank(id))
  WITH CHECK (
    public.has_tenant_permission(tenant_id, 'question:write') AND
    (class_id IS NULL OR public.can_access_class(tenant_id, class_id))
  );

DROP POLICY IF EXISTS "Learners can read published questions" ON public.questions;
CREATE POLICY "Learners can read published questions" ON public.questions
  FOR SELECT TO authenticated
  USING (
    status = 'published' AND
    public.can_access_question_bank(bank_id) AND
    public.has_tenant_permission(tenant_id, 'question:read')
  );

DROP POLICY IF EXISTS "Teachers can read all questions" ON public.questions;
CREATE POLICY "Teachers can read all questions" ON public.questions
  FOR SELECT TO authenticated
  USING (
    (public.is_platform_admin() OR public.is_tenant_admin(tenant_id) OR
     EXISTS (
       SELECT 1 FROM public.question_banks b
        WHERE b.id = bank_id AND b.class_id IS NOT NULL
          AND public.can_access_class(b.tenant_id, b.class_id)
     )) AND
    public.has_tenant_permission(tenant_id, 'question:write')
  );

DROP POLICY IF EXISTS "Teachers can manage questions" ON public.questions;
CREATE POLICY "Teachers can manage questions" ON public.questions
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_tenant_permission(tenant_id, 'question:write') AND
    public.can_access_question_bank(bank_id)
  );

DROP POLICY IF EXISTS "Teachers can update questions" ON public.questions;
CREATE POLICY "Teachers can update questions" ON public.questions
  FOR UPDATE TO authenticated
  USING (
    public.has_tenant_permission(tenant_id, 'question:write') AND
    public.can_access_question_bank(bank_id)
  )
  WITH CHECK (
    public.has_tenant_permission(tenant_id, 'question:write') AND
    public.can_access_question_bank(bank_id)
  );

DROP POLICY IF EXISTS "Teachers can delete questions" ON public.questions;
CREATE POLICY "Teachers can delete questions" ON public.questions
  FOR DELETE TO authenticated
  USING (
    public.has_tenant_permission(tenant_id, 'question:write') AND
    public.can_access_question_bank(bank_id)
  );

DROP POLICY IF EXISTS "Only teachers can read answer keys" ON public.question_answers;
CREATE POLICY "Only teachers can read answer keys" ON public.question_answers
  FOR SELECT TO authenticated
  USING (
    public.has_tenant_permission(tenant_id, 'question:write') AND
    EXISTS (
      SELECT 1
        FROM public.questions q
       WHERE q.id = question_id
         AND public.can_manage_question_bank(q.bank_id)
    )
  );

DROP POLICY IF EXISTS "Teachers can manage answer keys" ON public.question_answers;
CREATE POLICY "Teachers can manage answer keys" ON public.question_answers
  FOR ALL TO authenticated
  USING (
    public.has_tenant_permission(tenant_id, 'question:write') AND
    EXISTS (
      SELECT 1
        FROM public.questions q
       WHERE q.id = question_id
         AND public.can_manage_question_bank(q.bank_id)
    )
  )
  WITH CHECK (
    public.has_tenant_permission(tenant_id, 'question:write') AND
    EXISTS (
      SELECT 1
        FROM public.questions q
       WHERE q.id = question_id
         AND public.can_manage_question_bank(q.bank_id)
    )
  );

COMMIT;

-- Rollback note: drop answer-key, question and bank tables together; published
-- question history must be retained until active assessments are archived.
