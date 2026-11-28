import 'server-only';

import { ApiError } from '@/lib/api/errors';
import {
  canAccessBranch,
  canAccessClass,
  isTenantAdmin,
} from '@/lib/auth/authorization';
import {
  appendAuditEvent,
  requireTenantPermission,
  type AuthContext,
} from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/server';
import type { Tables } from '@/types/database';
import type {
  ClassCreateInput,
  EnrollmentCreateInput,
  EnrollmentStatus,
} from './validation';

export type ClassRow = Tables<'classes'>;
export type EnrollmentRow = Tables<'enrollments'>;

async function getClient() {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  return client;
}

function fail(messageKey: 'learn.error.loadFailed' | 'learn.error.saveFailed', error: { message: string }): never {
  throw new ApiError(500, 'database_error', messageKey, { detail: error.message });
}

export async function listClasses(
  context: AuthContext,
  tenantId: string,
): Promise<ClassRow[]> {
  requireTenantPermission(context, tenantId, 'class:read');

  const { data, error } = await (await getClient())
    .from('classes')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('name', { ascending: true });
  if (error) fail('learn.error.loadFailed', error);

  return (data ?? []).filter((classRow) =>
    canAccessClass(
      { ...context, userId: context.userId },
      tenantId,
      { teacherId: classRow.teacher_id, branchId: classRow.branch_id },
    ),
  );
}

export async function createClass(
  context: AuthContext,
  input: ClassCreateInput,
): Promise<ClassRow> {
  requireTenantPermission(context, input.tenantId, 'class:write');
  if (input.branchId && !canAccessBranch(context, input.tenantId, input.branchId)) {
    throw new ApiError(403, 'forbidden', 'learn.error.enrollmentDenied');
  }

  const teacherId = input.teacherId ?? context.userId;
  if (
    teacherId !== context.userId &&
    !isTenantAdmin(context, input.tenantId)
  ) {
    throw new ApiError(403, 'forbidden', 'learn.error.enrollmentDenied');
  }

  const { data, error } = await (await getClient())
    .from('classes')
    .insert({
      tenant_id: input.tenantId,
      branch_id: input.branchId ?? null,
      teacher_id: teacherId,
      name: input.name,
      code: input.code,
      description: input.description ?? null,
    })
    .select('*')
    .single();
  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'class.created',
    resourceType: 'class',
    resourceId: data.id,
    metadata: { code: data.code, teacherId },
  });

  return data;
}

export async function listEnrollments(
  context: AuthContext,
  tenantId: string,
  filters: {
    classId?: string;
    studentId?: string;
    courseId?: string;
    status?: EnrollmentStatus;
  } = {},
): Promise<EnrollmentRow[]> {
  requireTenantPermission(context, tenantId, 'enrollment:read');

  let query = (await getClient())
    .from('enrollments')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('enrolled_at', { ascending: false });
  if (filters.classId) query = query.eq('class_id', filters.classId);
  if (filters.studentId) query = query.eq('student_id', filters.studentId);
  if (filters.courseId) query = query.eq('course_id', filters.courseId);
  if (filters.status) query = query.eq('status', filters.status);

  const { data, error } = await query;
  if (error) fail('learn.error.loadFailed', error);

  const classIds = [...new Set((data ?? []).flatMap((row) => (row.class_id ? [row.class_id] : [])))];
  const classRows = classIds.length
    ? await (await getClient())
        .from('classes')
        .select('id, tenant_id, teacher_id, branch_id')
        .in('id', classIds)
    : { data: [], error: null };
  if (classRows.error) fail('learn.error.loadFailed', classRows.error);

  const classMap = new Map(
    (classRows.data ?? []).map((classRow) => [classRow.id, classRow]),
  );

  return (data ?? []).filter((enrollment) => {
    if (enrollment.student_id === context.userId) return true;
    if (isTenantAdmin(context, tenantId)) return true;
    if (!enrollment.class_id) return false;
    const classRow = classMap.get(enrollment.class_id);
    if (!classRow) return false;
    return canAccessClass(context, tenantId, {
      teacherId: classRow.teacher_id,
      branchId: classRow.branch_id,
    });
  });
}

export async function enrollStudent(
  context: AuthContext,
  input: EnrollmentCreateInput,
): Promise<EnrollmentRow> {
  const isSelf = (input.studentId ?? context.userId) === context.userId;
  if (!isSelf) {
    requireTenantPermission(context, input.tenantId, 'enrollment:write');
  } else {
    requireTenantPermission(context, input.tenantId, 'enrollment:read');
  }

  const client = await getClient();
  let classRow: Pick<ClassRow, 'id' | 'teacher_id' | 'branch_id'> | null = null;
  if (input.classId) {
    const { data, error } = await client
      .from('classes')
      .select('id, teacher_id, branch_id')
      .eq('id', input.classId)
      .eq('tenant_id', input.tenantId)
      .maybeSingle();
    if (error) fail('learn.error.loadFailed', error);
    if (!data) throw new ApiError(404, 'not_found', 'learn.error.notFound');
    classRow = data;
  }

  if (input.classId) {
    if (!classRow) throw new ApiError(404, 'not_found', 'learn.error.notFound');
    const allowed = isTenantAdmin(context, input.tenantId)
      ? (!classRow.branch_id || canAccessBranch(context, input.tenantId, classRow.branch_id))
      : canAccessClass(context, input.tenantId, {
          teacherId: classRow.teacher_id,
          branchId: classRow.branch_id,
        });
    if (!allowed) throw new ApiError(403, 'forbidden', 'learn.error.enrollmentDenied');
  } else if (isSelf) {
    const { data: course, error: courseError } = await client
      .from('courses')
      .select('id, status')
      .eq('id', input.courseId)
      .eq('tenant_id', input.tenantId)
      .maybeSingle();
    if (courseError) fail('learn.error.loadFailed', courseError);
    if (!course || course.status !== 'published') {
      throw new ApiError(400, 'validation_failed', 'learn.error.courseNotPublished');
    }
  }

  const { data, error } = await client
    .from('enrollments')
    .insert({
      tenant_id: input.tenantId,
      course_id: input.courseId,
      student_id: input.studentId ?? context.userId,
      class_id: input.classId ?? null,
      status: input.status,
    })
    .select('*')
    .single();
  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'enrollment.created',
    resourceType: 'enrollment',
    resourceId: data.id,
    metadata: { courseId: data.course_id, studentId: data.student_id },
  });

  return data;
}

export async function listStudentCourses(
  context: AuthContext,
  tenantId: string,
): Promise<Array<{ enrollment: EnrollmentRow; course: Tables<'courses'> }>> {
  const enrollments = await listEnrollments(context, tenantId, {
    studentId: context.userId,
    status: 'active',
  });
  if (enrollments.length === 0) return [];

  const { data: courses, error } = await (await getClient())
    .from('courses')
    .select('*')
    .in(
      'id',
      enrollments.map((enrollment) => enrollment.course_id),
    );
  if (error) fail('learn.error.loadFailed', error);

  const courseMap = new Map((courses ?? []).map((course) => [course.id, course]));
  return enrollments.flatMap((enrollment) => {
    const course = courseMap.get(enrollment.course_id);
    return course ? [{ enrollment, course }] : [];
  });
}
