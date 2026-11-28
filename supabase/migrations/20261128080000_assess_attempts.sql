-- ZAWY-034/ZAWY-035 — ASSESS attempts, accommodations, provisional scoring
-- and human-reviewed results. No final decision is automated.

BEGIN;

CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  bank_id UUID REFERENCES public.question_banks(id) ON DELETE SET NULL,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  instructions TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  time_limit_seconds INTEGER CHECK (time_limit_seconds IS NULL OR time_limit_seconds > 0),
  max_attempts INTEGER NOT NULL DEFAULT 1 CHECK (max_attempts BETWEEN 1 AND 10),
  due_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.assessment_questions (
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
  PRIMARY KEY (assessment_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.assessment_accommodations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  extra_time_seconds INTEGER NOT NULL DEFAULT 0 CHECK (extra_time_seconds >= 0),
  allowed_attempts INTEGER CHECK (allowed_attempts IS NULL OR allowed_attempts BETWEEN 1 AND 10),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.assessment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  accommodation_id UUID REFERENCES public.assessment_accommodations(id) ON DELETE SET NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  provisional_score NUMERIC(8, 2),
  max_score NUMERIC(8, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, student_id, attempt_number)
);

CREATE TABLE IF NOT EXISTS public.assessment_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  attempt_id UUID NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  selected_options JSONB NOT NULL DEFAULT '[]'::JSONB,
  text_answer TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, question_id)
);

-- Deliberately separates provisional computation from the final, human-owned
-- result. A reviewer must set final_score and review_status explicitly.
CREATE TABLE IF NOT EXISTS public.assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  attempt_id UUID NOT NULL UNIQUE REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  provisional_score NUMERIC(8, 2),
  final_score NUMERIC(8, 2),
  review_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'reviewed', 'returned')),
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS assessments_tenant_status_idx
  ON public.assessments (tenant_id, status);
CREATE INDEX IF NOT EXISTS assessment_attempts_student_idx
  ON public.assessment_attempts (student_id, status);
CREATE INDEX IF NOT EXISTS assessment_results_review_idx
  ON public.assessment_results (tenant_id, review_status);

DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'assessments', 'assessment_accommodations', 'assessment_attempts',
    'assessment_answers', 'assessment_results'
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

CREATE OR REPLACE FUNCTION public.can_manage_assessment(p_assessment UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.assessments a
     WHERE a.id = p_assessment
       AND public.has_tenant_permission(a.tenant_id, 'assessment:write')
       AND (
         public.is_platform_admin() OR
         public.is_tenant_admin(a.tenant_id) OR
         a.class_id IS NULL OR
         public.can_access_class(a.tenant_id, a.class_id)
       )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_take_assessment(p_assessment UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.assessments a
     WHERE a.id = p_assessment
       AND (
         public.can_manage_assessment(a.id) OR
         (
           a.status = 'published' AND
           (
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

CREATE OR REPLACE FUNCTION public.can_read_attempt(p_attempt UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.assessment_attempts t
     WHERE t.id = p_attempt
       AND (
         t.student_id = auth.uid() OR
         public.can_manage_assessment(t.assessment_id)
       )
  );
$$;

INSERT INTO public.permissions (code, module, description) VALUES
  ('assessment:read', 'ASSESS', 'Read assessments and results in scope'),
  ('assessment:write', 'ASSESS', 'Create and manage assessments'),
  ('assessment:review', 'ASSESS', 'Review assessment results'),
  ('attempt:write', 'ASSESS', 'Start and submit assessment attempts')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin', 'teacher')
   AND p.code IN ('assessment:read', 'assessment:write', 'assessment:review', 'attempt:write')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('student', 'parent')
   AND p.code IN ('assessment:read', 'attempt:write')
ON CONFLICT DO NOTHING;

ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_accommodations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.assessments FROM anon;
REVOKE ALL ON public.assessment_questions FROM anon;
REVOKE ALL ON public.assessment_accommodations FROM anon;
REVOKE ALL ON public.assessment_attempts FROM anon;
REVOKE ALL ON public.assessment_answers FROM anon;
REVOKE ALL ON public.assessment_results FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessments TO authenticated;
GRANT SELECT ON public.assessment_questions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_accommodations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_attempts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_answers TO authenticated;
GRANT SELECT, UPDATE ON public.assessment_results TO authenticated;

DROP POLICY IF EXISTS "Scoped users can read assessments" ON public.assessments;
CREATE POLICY "Scoped users can read assessments" ON public.assessments
  FOR SELECT TO authenticated
  USING (
    public.can_take_assessment(id) AND
    public.has_tenant_permission(tenant_id, 'assessment:read')
  );

DROP POLICY IF EXISTS "Teachers can manage assessments" ON public.assessments;
CREATE POLICY "Teachers can manage assessments" ON public.assessments
  FOR ALL TO authenticated
  USING (public.can_manage_assessment(id))
  WITH CHECK (
    public.has_tenant_permission(tenant_id, 'assessment:write') AND
    (class_id IS NULL OR public.can_access_class(tenant_id, class_id))
  );

DROP POLICY IF EXISTS "Scoped users can read assessment questions" ON public.assessment_questions;
CREATE POLICY "Scoped users can read assessment questions" ON public.assessment_questions
  FOR SELECT TO authenticated
  USING (public.can_take_assessment(assessment_id));

DROP POLICY IF EXISTS "Teachers can manage assessment questions" ON public.assessment_questions;
CREATE POLICY "Teachers can manage assessment questions" ON public.assessment_questions
  FOR ALL TO authenticated
  USING (public.can_manage_assessment(assessment_id))
  WITH CHECK (public.can_manage_assessment(assessment_id));

DROP POLICY IF EXISTS "Owners and teachers can read accommodations" ON public.assessment_accommodations;
CREATE POLICY "Owners and teachers can read accommodations" ON public.assessment_accommodations
  FOR SELECT TO authenticated
  USING (
    student_id = auth.uid() OR
    public.can_manage_assessment(assessment_id)
  );

DROP POLICY IF EXISTS "Teachers can manage accommodations" ON public.assessment_accommodations;
CREATE POLICY "Teachers can manage accommodations" ON public.assessment_accommodations
  FOR ALL TO authenticated
  USING (public.can_manage_assessment(assessment_id))
  WITH CHECK (public.can_manage_assessment(assessment_id));

DROP POLICY IF EXISTS "Owners and teachers can read attempts" ON public.assessment_attempts;
CREATE POLICY "Owners and teachers can read attempts" ON public.assessment_attempts
  FOR SELECT TO authenticated
  USING (public.can_read_attempt(id));

DROP POLICY IF EXISTS "Students can start attempts" ON public.assessment_attempts;
CREATE POLICY "Students can start attempts" ON public.assessment_attempts
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid() AND
    public.has_tenant_permission(tenant_id, 'attempt:write') AND
    public.can_take_assessment(assessment_id)
  );

DROP POLICY IF EXISTS "Owners can update draft attempts" ON public.assessment_attempts;
CREATE POLICY "Owners can update draft attempts" ON public.assessment_attempts
  FOR UPDATE TO authenticated
  USING (student_id = auth.uid() AND status = 'draft')
  WITH CHECK (student_id = auth.uid() AND status = 'draft');

DROP POLICY IF EXISTS "Owners and teachers can read answers" ON public.assessment_answers;
CREATE POLICY "Owners and teachers can read answers" ON public.assessment_answers
  FOR SELECT TO authenticated
  USING (public.can_read_attempt(attempt_id));

DROP POLICY IF EXISTS "Owners can write answers on draft attempts" ON public.assessment_answers;
CREATE POLICY "Owners can write answers on draft attempts" ON public.assessment_answers
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.assessment_attempts t
       WHERE t.id = attempt_id
         AND t.student_id = auth.uid()
         AND t.status = 'draft'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assessment_attempts t
       WHERE t.id = attempt_id
         AND t.student_id = auth.uid()
         AND t.status = 'draft'
    )
  );

DROP POLICY IF EXISTS "Owners and reviewers can read results" ON public.assessment_results;
CREATE POLICY "Owners and reviewers can read results" ON public.assessment_results
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.assessment_attempts t
       WHERE t.id = attempt_id AND t.student_id = auth.uid()
    ) OR
    (
      public.has_tenant_permission(tenant_id, 'assessment:review') AND
      EXISTS (
        SELECT 1 FROM public.assessment_attempts t
         WHERE t.id = attempt_id AND public.can_manage_assessment(t.assessment_id)
      )
    )
  );

-- Reviewers only: the owner must never be able to set their own final result.
DROP POLICY IF EXISTS "Reviewers can update results" ON public.assessment_results;
CREATE POLICY "Reviewers can update results" ON public.assessment_results
  FOR UPDATE TO authenticated
  USING (
    public.has_tenant_permission(tenant_id, 'assessment:review') AND
    EXISTS (
      SELECT 1 FROM public.assessment_attempts t
       WHERE t.id = attempt_id AND public.can_manage_assessment(t.assessment_id)
    )
  )
  WITH CHECK (
    public.has_tenant_permission(tenant_id, 'assessment:review') AND
    EXISTS (
      SELECT 1 FROM public.assessment_attempts t
       WHERE t.id = attempt_id AND public.can_manage_assessment(t.assessment_id)
    )
  );

-- Provisional score is computed server-side from a teacher-authored key. The
-- result row stays pending until a human reviewer sets final_score.
CREATE OR REPLACE FUNCTION public.submit_assessment_attempt(p_attempt UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_attempt public.assessment_attempts%ROWTYPE;
  v_score NUMERIC(8, 2) := 0;
  v_max NUMERIC(8, 2) := 0;
  v_row RECORD;
  v_time_limit INTEGER;
  v_extra_seconds INTEGER := 0;
  v_started_at TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_attempt FROM public.assessment_attempts WHERE id = p_attempt;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'attempt_not_found';
  END IF;
  IF v_attempt.student_id <> auth.uid() THEN
    RAISE EXCEPTION 'attempt_owner_only';
  END IF;
  IF v_attempt.status <> 'draft' THEN
    RAISE EXCEPTION 'attempt_already_submitted';
  END IF;

  SELECT a.time_limit_seconds, COALESCE(acc.extra_time_seconds, 0), t.started_at
    INTO v_time_limit, v_extra_seconds, v_started_at
    FROM public.assessment_attempts t
    JOIN public.assessments a ON a.id = t.assessment_id
    LEFT JOIN public.assessment_accommodations acc ON acc.id = t.accommodation_id
   WHERE t.id = p_attempt;

  IF v_time_limit IS NOT NULL
     AND now() > v_started_at + make_interval(secs => (v_time_limit + v_extra_seconds)::INTEGER) THEN
    RAISE EXCEPTION 'attempt_expired';
  END IF;

  FOR v_row IN
    SELECT q.id,
           q.points,
           q.question_type,
           COALESCE(a.correct_options, '[]'::JSONB) AS correct_options,
           a.expected_text,
           ans.selected_options,
           ans.text_answer
      FROM public.assessment_questions aq
      JOIN public.questions q ON q.id = aq.question_id
      LEFT JOIN public.question_answers a ON a.question_id = q.id
      LEFT JOIN public.assessment_answers ans
        ON ans.attempt_id = p_attempt AND ans.question_id = q.id
     WHERE aq.assessment_id = v_attempt.assessment_id
  LOOP
    v_max := v_max + v_row.points;
    IF v_row.question_type = 'short_answer' THEN
      IF v_row.expected_text IS NOT NULL AND v_row.text_answer IS NOT NULL
         AND lower(btrim(v_row.expected_text)) = lower(btrim(v_row.text_answer)) THEN
        v_score := v_score + v_row.points;
      END IF;
    ELSIF jsonb_array_length(v_row.correct_options) > 0
      AND (
        SELECT array_agg(value ORDER BY value)
          FROM jsonb_array_elements_text(v_row.correct_options)
      ) IS NOT DISTINCT FROM (
        SELECT array_agg(value ORDER BY value)
          FROM jsonb_array_elements_text(COALESCE(v_row.selected_options, '[]'::JSONB))
      ) THEN
      v_score := v_score + v_row.points;
    END IF;
  END LOOP;

  UPDATE public.assessment_attempts
     SET status = 'submitted',
         submitted_at = now(),
         provisional_score = v_score,
         max_score = v_max
   WHERE id = p_attempt;

  INSERT INTO public.assessment_results (tenant_id, attempt_id, provisional_score, review_status)
  VALUES (v_attempt.tenant_id, p_attempt, v_score, 'pending')
  ON CONFLICT (attempt_id) DO NOTHING;

  RETURN p_attempt;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_assessment_attempt(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_assessment_attempt(UUID) TO authenticated;

COMMIT;

-- Rollback note: drop results, answers, attempts, accommodations and assessment
-- links together. Submitted attempts and reviewed results are retained records.
