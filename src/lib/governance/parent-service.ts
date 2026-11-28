import 'server-only';

import { ApiError } from '@/lib/api/errors';
import { isTenantAdmin } from '@/lib/auth/authorization';
import { appendAuditEvent, type AuthContext } from '@/lib/auth/context';
import { rollupProgress, type CourseProgressRollup } from '@/lib/learn/progress-rollup';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export type ChildSummary = {
  studentId: string;
  tenantId: string;
  displayName: string;
  canViewProgress: boolean;
  canViewConsent: boolean;
  canMessage: boolean;
};

export type ChildCourseSummary = {
  enrollmentId: string;
  courseId: string;
  title: string;
  rollup: CourseProgressRollup;
};

type Capability = 'progress' | 'consent' | 'message';

async function assertGuardianAccess(
  context: AuthContext,
  tenantId: string,
  studentId: string,
  capability: Capability,
): Promise<void> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  const { data, error } = await client.rpc('guardian_can_view', {
    p_tenant: tenantId,
    p_student: studentId,
    p_area: capability,
  });
  if (error) throw new ApiError(500, 'database_error', 'error.generic', { detail: error.message });
  if (!data && context.userId !== studentId && !isTenantAdmin(context, tenantId)) {
    throw new ApiError(403, 'forbidden', 'governance.error.denied');
  }
}

/** Only children linked to this guardian, with names resolved server-side. */
export async function listChildren(context: AuthContext): Promise<ChildSummary[]> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  const { data: guardians, error } = await client
    .from('guardians')
    .select('id')
    .eq('user_id', context.userId)
    .eq('is_active', true);
  if (error) throw new ApiError(500, 'database_error', 'error.generic', { detail: error.message });
  const guardianIds = (guardians ?? []).map((item) => item.id);
  if (guardianIds.length === 0) return [];

  const { data: links, error: linkError } = await client
    .from('student_guardians')
    .select('*')
    .in('guardian_id', guardianIds)
    .order('created_at', { ascending: false });
  if (linkError) {
    throw new ApiError(500, 'database_error', 'error.generic', { detail: linkError.message });
  }

  const admin = getAdminClient();
  const studentIds = [...new Set((links ?? []).map((link) => link.student_id))];
  const { data: profiles, error: profileError } = studentIds.length
    ? await admin.from('user_profiles').select('user_id, full_name').in('user_id', studentIds)
    : { data: [], error: null };
  if (profileError) {
    throw new ApiError(500, 'database_error', 'error.generic', { detail: profileError.message });
  }
  const names = new Map((profiles ?? []).map((profile) => [profile.user_id, profile.full_name]));

  return (links ?? []).map((link) => ({
    studentId: link.student_id,
    tenantId: link.tenant_id,
    displayName: names.get(link.student_id) ?? link.student_id,
    canViewProgress: link.can_view_progress,
    canViewConsent: link.can_view_consent,
    canMessage: link.can_message,
  }));
}

/** Progress rollups for one linked child, computed from published content only. */
export async function listChildCourses(
  context: AuthContext,
  tenantId: string,
  studentId: string,
): Promise<ChildCourseSummary[]> {
  await assertGuardianAccess(context, tenantId, studentId, 'progress');

  const admin = getAdminClient();
  const { data: enrollments, error: enrollmentError } = await admin
    .from('enrollments')
    .select('id, course_id')
    .eq('tenant_id', tenantId)
    .eq('student_id', studentId)
    .eq('status', 'active');
  if (enrollmentError) {
    throw new ApiError(500, 'database_error', 'error.generic', {
      detail: enrollmentError.message,
    });
  }
  if (!enrollments || enrollments.length === 0) return [];

  const courseIds = enrollments.map((row) => row.course_id);
  const [coursesResult, modulesResult, progressResult] = await Promise.all([
    admin.from('courses').select('id, title').in('id', courseIds),
    admin
      .from('modules')
      .select('id, course_id, title, position')
      .in('course_id', courseIds)
      .eq('status', 'published'),
    admin
      .from('progress_records')
      .select('course_id, lesson_id')
      .eq('tenant_id', tenantId)
      .eq('student_id', studentId)
      .eq('status', 'completed'),
  ]);
  for (const result of [coursesResult, modulesResult, progressResult]) {
    if (result.error) {
      throw new ApiError(500, 'database_error', 'error.generic', { detail: result.error.message });
    }
  }

  const moduleRows = modulesResult.data ?? [];
  const moduleIds = moduleRows.map((module) => module.id);
  const lessonsResult = moduleIds.length
    ? await admin
        .from('lessons')
        .select('id, module_id, title, position')
        .in('module_id', moduleIds)
        .eq('status', 'published')
    : { data: [], error: null };
  if (lessonsResult.error) {
    throw new ApiError(500, 'database_error', 'error.generic', {
      detail: lessonsResult.error.message,
    });
  }

  const completedByCourse = new Map<string, string[]>();
  for (const row of progressResult.data ?? []) {
    const existing = completedByCourse.get(row.course_id) ?? [];
    existing.push(row.lesson_id);
    completedByCourse.set(row.course_id, existing);
  }

  const courseMap = new Map((coursesResult.data ?? []).map((course) => [course.id, course.title]));
  return enrollments.flatMap((enrollment) => {
    const title = courseMap.get(enrollment.course_id);
    if (!title) return [];
    const rollup = rollupProgress(
      enrollment.course_id,
      studentId,
      moduleRows.filter((module) => module.course_id === enrollment.course_id),
      (lessonsResult.data ?? []).filter((lesson) =>
        moduleRows.some(
          (module) => module.id === lesson.module_id && module.course_id === enrollment.course_id,
        ),
      ),
      completedByCourse.get(enrollment.course_id) ?? [],
    );
    return [{ enrollmentId: enrollment.id, courseId: enrollment.course_id, title, rollup }];
  });
}

export async function logParentChildView(
  context: AuthContext,
  tenantId: string,
  studentId: string,
): Promise<void> {
  await appendAuditEvent({
    tenantId,
    actorUserId: context.userId,
    action: 'parent.child_viewed',
    resourceType: 'student',
    resourceId: studentId,
  });
}
