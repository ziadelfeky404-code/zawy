import 'server-only';

import { ApiError } from '@/lib/api/errors';
import { canAccessClass, isTenantAdmin } from '@/lib/auth/authorization';
import {
  appendAuditEvent,
  requireTenantPermission,
  type AuthContext,
} from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/server';
import type { Json, Tables } from '@/types/database';
import { rollupProgress, type CourseProgressRollup } from './progress-rollup';
import type { ProgressRecordInput } from './validation';

export type ProgressRow = Tables<'progress_records'>;
export type { CourseProgressRollup } from './progress-rollup';

type LearnClient = NonNullable<Awaited<ReturnType<typeof createClient>>>;

async function getClient(): Promise<LearnClient> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  return client;
}

function fail(messageKey: 'learn.error.loadFailed' | 'learn.error.saveFailed', error: { message: string }): never {
  throw new ApiError(500, 'database_error', messageKey, { detail: error.message });
}

async function assertCanReadProgress(
  context: AuthContext,
  tenantId: string,
  studentId: string,
): Promise<void> {
  if (studentId === context.userId || context.cmsAdmin || isTenantAdmin(context, tenantId)) {
    return;
  }

  const client = await getClient();
  const { data: guardianAllowed, error: guardianError } = await client.rpc('guardian_can_view', {
    p_tenant: tenantId,
    p_student: studentId,
    p_area: 'progress',
  });
  if (guardianError) fail('learn.error.loadFailed', guardianError);
  if (guardianAllowed) return;

  const { data: enrollments, error } = await client
    .from('enrollments')
    .select('class_id')
    .eq('tenant_id', tenantId)
    .eq('student_id', studentId)
    .eq('status', 'active');
  if (error) fail('learn.error.loadFailed', error);

  const classIds = [...new Set((enrollments ?? []).flatMap((row) => (row.class_id ? [row.class_id] : [])))];
  if (classIds.length === 0) {
    throw new ApiError(403, 'forbidden', 'learn.error.progressDenied');
  }

  const { data: classes, error: classError } = await client
    .from('classes')
    .select('id, teacher_id, branch_id')
    .in('id', classIds);
  if (classError) fail('learn.error.loadFailed', classError);

  const allowed = (classes ?? []).some((classRow) =>
    canAccessClass(context, tenantId, {
      teacherId: classRow.teacher_id,
      branchId: classRow.branch_id,
    }),
  );
  if (!allowed) throw new ApiError(403, 'forbidden', 'learn.error.progressDenied');
}

export async function saveProgress(
  context: AuthContext,
  input: ProgressRecordInput,
): Promise<ProgressRow> {
  requireTenantPermission(context, input.tenantId, 'progress:write');

  const client = await getClient();
  const { data: lesson, error: lessonError } = await client
    .from('lessons')
    .select('id, tenant_id, module_id, status')
    .eq('id', input.lessonId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (lessonError) fail('learn.error.loadFailed', lessonError);
  if (!lesson) throw new ApiError(404, 'not_found', 'learn.error.notFound');
  if (lesson.status !== 'published') {
    throw new ApiError(400, 'validation_failed', 'learn.error.lessonNotPublished');
  }

  const { data: module, error: moduleError } = await client
    .from('modules')
    .select('id, course_id, status')
    .eq('id', lesson.module_id)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (moduleError) fail('learn.error.loadFailed', moduleError);
  if (!module || module.status !== 'published') {
    throw new ApiError(404, 'not_found', 'learn.error.notFound');
  }

  const { data: enrollment, error: enrollmentError } = await client
    .from('enrollments')
    .select('id')
    .eq('tenant_id', input.tenantId)
    .eq('course_id', module.course_id)
    .eq('student_id', context.userId)
    .eq('status', 'active')
    .maybeSingle();
  if (enrollmentError) fail('learn.error.loadFailed', enrollmentError);
  if (!enrollment) {
    throw new ApiError(403, 'forbidden', 'learn.error.lessonNotEnrolled');
  }

  const { data: existing, error: existingError } = await client
    .from('progress_records')
    .select('*')
    .eq('student_id', context.userId)
    .eq('lesson_id', input.lessonId)
    .maybeSingle();
  if (existingError) fail('learn.error.loadFailed', existingError);

  const record = {
    tenant_id: input.tenantId,
    student_id: context.userId,
    lesson_id: input.lessonId,
    module_id: lesson.module_id,
    course_id: module.course_id,
    status: input.status,
    completed_at:
      input.status === 'completed'
        ? (existing?.completed_at ?? new Date().toISOString())
        : null,
    time_spent_seconds:
      input.timeSpentSeconds ?? existing?.time_spent_seconds ?? 0,
    last_position_seconds:
      input.lastPositionSeconds !== undefined
        ? input.lastPositionSeconds
        : (existing?.last_position_seconds ?? null),
    metadata: (input.metadata ?? existing?.metadata ?? {}) as Json,
  };

  const result = existing
    ? await client
        .from('progress_records')
        .update(record)
        .eq('id', existing.id)
        .select('*')
        .single()
    : await client.from('progress_records').insert(record).select('*').single();
  if (result.error || !result.data) {
    fail('learn.error.saveFailed', result.error ?? new Error('no row returned'));
  }

  await appendAuditEvent({
    tenantId: result.data.tenant_id,
    actorUserId: context.userId,
    action: input.status === 'completed' ? 'progress.completed' : 'progress.started',
    resourceType: 'lesson',
    resourceId: input.lessonId,
    metadata: { courseId: module.course_id, moduleId: module.id },
  });

  return result.data;
}

export async function getCourseProgress(
  context: AuthContext,
  courseId: string,
  studentId: string = context.userId,
): Promise<CourseProgressRollup> {
  const client = await getClient();
  const { data: course, error } = await client
    .from('courses')
    .select('id, tenant_id')
    .eq('id', courseId)
    .maybeSingle();
  if (error) fail('learn.error.loadFailed', error);
  if (!course) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  requireTenantPermission(context, course.tenant_id, 'progress:read');
  await assertCanReadProgress(context, course.tenant_id, studentId);

  const { data: modules, error: moduleError } = await client
    .from('modules')
    .select('id, title, position')
    .eq('course_id', courseId)
    .eq('status', 'published')
    .order('position', { ascending: true });
  if (moduleError) fail('learn.error.loadFailed', moduleError);

  const moduleRows = modules ?? [];
  const moduleIds = moduleRows.map((module) => module.id);
  const lessons = moduleIds.length
    ? await client
        .from('lessons')
        .select('id, module_id, title, position')
        .in('module_id', moduleIds)
        .eq('status', 'published')
        .order('position', { ascending: true })
    : { data: [], error: null };
  if (lessons.error) fail('learn.error.loadFailed', lessons.error);

  const progress = await client
    .from('progress_records')
    .select('lesson_id')
    .eq('student_id', studentId)
    .eq('course_id', courseId)
    .eq('status', 'completed');
  if (progress.error) fail('learn.error.loadFailed', progress.error);

  return rollupProgress(
    courseId,
    studentId,
    moduleRows,
    lessons.data ?? [],
    (progress.data ?? []).map((row) => row.lesson_id),
  );
}

export async function listStudentProgress(
  context: AuthContext,
  tenantId: string,
  studentId: string = context.userId,
): Promise<CourseProgressRollup[]> {
  requireTenantPermission(context, tenantId, 'progress:read');
  await assertCanReadProgress(context, tenantId, studentId);

  const client = await getClient();
  const { data, error } = await client
    .from('enrollments')
    .select('course_id')
    .eq('tenant_id', tenantId)
    .eq('student_id', studentId)
    .eq('status', 'active');
  if (error) fail('learn.error.loadFailed', error);

  const courseIds = [...new Set((data ?? []).map((row) => row.course_id))];
  const results: CourseProgressRollup[] = [];
  for (const courseId of courseIds) {
    results.push(await getCourseProgress(context, courseId, studentId));
  }
  return results;
}
