import 'server-only';

import { ApiError } from '@/lib/api/errors';
import {
  canAccessClass,
  isTenantAdmin,
} from '@/lib/auth/authorization';
import {
  appendAuditEvent,
  requireTenantPermission,
  type AuthContext,
} from '@/lib/auth/context';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { Tables } from '@/types/database';
import type {
  AssignmentCreateInput,
  SubmissionCreateInput,
  SubmissionReviewInput,
} from './validation';

export type AssignmentRow = Tables<'assignments'>;
export type SubmissionRow = Tables<'submissions'>;

type LearnClient = NonNullable<Awaited<ReturnType<typeof createClient>>>;
type ClassScope = { teacher_id: string; branch_id: string | null };

const SUBMISSIONS_BUCKET = 'learn-submissions';
const DOWNLOAD_TTL_SECONDS = 60 * 60;

async function getClient(): Promise<LearnClient> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  return client;
}

function fail(
  messageKey:
    | 'learn.error.loadFailed'
    | 'learn.error.saveFailed'
    | 'learn.error.submissionUploadFailed',
  error: { message: string },
): never {
  throw new ApiError(500, 'database_error', messageKey, { detail: error.message });
}

function safeFileName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'file';
}

async function loadClassScope(client: LearnClient, ids: string[]): Promise<Map<string, ClassScope>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await client
    .from('classes')
    .select('id, teacher_id, branch_id')
    .in('id', ids);
  if (error) fail('learn.error.loadFailed', error);
  return new Map((data ?? []).map((row) => [row.id, row]));
}

async function enrolledCourseIds(client: LearnClient, userId: string): Promise<Set<string>> {
  const { data, error } = await client
    .from('enrollments')
    .select('course_id')
    .eq('student_id', userId)
    .eq('status', 'active');
  if (error) fail('learn.error.loadFailed', error);
  return new Set((data ?? []).map((row) => row.course_id));
}

function canReadAssignmentRecord(
  context: AuthContext,
  assignment: Pick<AssignmentRow, 'tenant_id' | 'class_id' | 'course_id'>,
  classScope: ClassScope | undefined,
  enrolledCourses: Set<string>,
): boolean {
  if (context.cmsAdmin || isTenantAdmin(context, assignment.tenant_id)) return true;
  if (assignment.class_id && classScope) {
    return canAccessClass(context, assignment.tenant_id, {
      teacherId: classScope.teacher_id,
      branchId: classScope.branch_id,
    });
  }
  return Boolean(assignment.course_id && enrolledCourses.has(assignment.course_id));
}

function canReadSubmissionRecord(
  context: AuthContext,
  submission: Pick<SubmissionRow, 'tenant_id' | 'student_id' | 'class_id'>,
  classScope: ClassScope | undefined,
): boolean {
  if (submission.student_id === context.userId) return true;
  if (context.cmsAdmin || isTenantAdmin(context, submission.tenant_id)) return true;
  if (!submission.class_id || !classScope) return false;
  return canAccessClass(context, submission.tenant_id, {
    teacherId: classScope.teacher_id,
    branchId: classScope.branch_id,
  });
}

export async function listAssignments(
  context: AuthContext,
  tenantId: string,
  filters: {
    classId?: string;
    courseId?: string;
    status?: AssignmentRow['status'];
  } = {},
): Promise<AssignmentRow[]> {
  requireTenantPermission(context, tenantId, 'assignment:read');

  const client = await getClient();
  let query = client
    .from('assignments')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('due_at', { ascending: true });
  if (filters.classId) query = query.eq('class_id', filters.classId);
  if (filters.courseId) query = query.eq('course_id', filters.courseId);
  if (filters.status) query = query.eq('status', filters.status);

  const { data, error } = await query;
  if (error) fail('learn.error.loadFailed', error);

  const rows = data ?? [];
  const classScope = await loadClassScope(
    client,
    rows.flatMap((row) => (row.class_id ? [row.class_id] : [])),
  );
  const enrolled = await enrolledCourseIds(client, context.userId);

  return rows.filter((row) =>
    canReadAssignmentRecord(context, row, row.class_id ? classScope.get(row.class_id) : undefined, enrolled),
  );
}

export async function createAssignment(
  context: AuthContext,
  input: AssignmentCreateInput,
): Promise<AssignmentRow> {
  requireTenantPermission(context, input.tenantId, 'assignment:write');

  const client = await getClient();
  if (input.classId) {
    const { data, error } = await client
      .from('classes')
      .select('id, teacher_id, branch_id')
      .eq('id', input.classId)
      .eq('tenant_id', input.tenantId)
      .maybeSingle();
    if (error) fail('learn.error.loadFailed', error);
    if (!data) throw new ApiError(404, 'not_found', 'learn.error.notFound');
    if (!canAccessClass(context, input.tenantId, {
      teacherId: data.teacher_id,
      branchId: data.branch_id,
    })) {
      throw new ApiError(403, 'forbidden', 'learn.error.assignmentDenied');
    }
  }

  if (input.courseId) {
    const { data, error } = await client
      .from('courses')
      .select('id')
      .eq('id', input.courseId)
      .eq('tenant_id', input.tenantId)
      .maybeSingle();
    if (error) fail('learn.error.loadFailed', error);
    if (!data) throw new ApiError(404, 'not_found', 'learn.error.notFound');
  }

  if (input.lessonId) {
    const { data, error } = await client
      .from('lessons')
      .select('id')
      .eq('id', input.lessonId)
      .eq('tenant_id', input.tenantId)
      .maybeSingle();
    if (error) fail('learn.error.loadFailed', error);
    if (!data) throw new ApiError(404, 'not_found', 'learn.error.notFound');
  }

  const { data, error } = await client
    .from('assignments')
    .insert({
      tenant_id: input.tenantId,
      course_id: input.courseId ?? null,
      lesson_id: input.lessonId ?? null,
      class_id: input.classId ?? null,
      title: input.title,
      instructions: input.instructions ?? null,
      due_at: input.dueAt ? new Date(input.dueAt).toISOString() : null,
      status: input.status,
      created_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'assignment.created',
    resourceType: 'assignment',
    resourceId: data.id,
    metadata: { classId: data.class_id, courseId: data.course_id, status: data.status },
  });

  return data;
}

export async function listSubmissions(
  context: AuthContext,
  tenantId: string,
  filters: {
    assignmentId?: string;
    studentId?: string;
    status?: SubmissionRow['status'];
  } = {},
): Promise<SubmissionRow[]> {
  requireTenantPermission(context, tenantId, 'assignment:read');

  const client = await getClient();
  let query = client
    .from('submissions')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });
  if (filters.assignmentId) query = query.eq('assignment_id', filters.assignmentId);
  if (filters.studentId) query = query.eq('student_id', filters.studentId);
  if (filters.status) query = query.eq('status', filters.status);

  const { data, error } = await query;
  if (error) fail('learn.error.loadFailed', error);

  const rows = data ?? [];
  const classScope = await loadClassScope(
    client,
    rows.flatMap((row) => (row.class_id ? [row.class_id] : [])),
  );

  return rows.filter((row) =>
    canReadSubmissionRecord(context, row, row.class_id ? classScope.get(row.class_id) : undefined),
  );
}

export async function createSubmission(
  context: AuthContext,
  input: SubmissionCreateInput,
): Promise<{
  submission: SubmissionRow;
  upload?: { path: string; token: string; signedUrl: string };
}> {
  requireTenantPermission(context, input.tenantId, 'submission:write');

  const client = await getClient();
  const { data: assignment, error: assignmentError } = await client
    .from('assignments')
    .select('*')
    .eq('id', input.assignmentId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (assignmentError) fail('learn.error.loadFailed', assignmentError);
  if (!assignment) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  const classScope = assignment.class_id
    ? (await loadClassScope(client, [assignment.class_id])).get(assignment.class_id)
    : undefined;
  const enrolled = await enrolledCourseIds(client, context.userId);
  if (!canReadAssignmentRecord(context, assignment, classScope, enrolled)) {
    throw new ApiError(403, 'forbidden', 'learn.error.assignmentDenied');
  }
  if (!isTenantAdmin(context, input.tenantId) && assignment.status !== 'published') {
    throw new ApiError(400, 'validation_failed', 'learn.error.assignmentNotPublished');
  }

  const { data: existing, error: existingError } = await client
    .from('submissions')
    .select('id')
    .eq('assignment_id', input.assignmentId)
    .eq('student_id', context.userId)
    .maybeSingle();
  if (existingError) fail('learn.error.loadFailed', existingError);
  if (existing) {
    throw new ApiError(409, 'conflict', 'learn.error.submissionExists');
  }

  let upload: { path: string; token: string; signedUrl: string } | undefined;
  let storagePath: string | null = null;
  if (input.fileName && input.mimeType && input.fileSize) {
    storagePath = `${input.tenantId}/${input.assignmentId}/${context.userId}/${crypto.randomUUID()}-${safeFileName(input.fileName)}`;
    const result = await getAdminClient()
      .storage.from(SUBMISSIONS_BUCKET)
      .createSignedUploadUrl(storagePath);
    if (result.error || !result.data) {
      fail('learn.error.submissionUploadFailed', result.error ?? new Error('no upload url'));
    }
    upload = { path: storagePath, token: result.data.token, signedUrl: result.data.signedUrl };
  }

  const { data, error } = await client
    .from('submissions')
    .insert({
      tenant_id: input.tenantId,
      assignment_id: input.assignmentId,
      student_id: context.userId,
      class_id: assignment.class_id,
      text_answer: input.textAnswer ?? null,
      storage_path: storagePath,
      mime_type: input.mimeType ?? null,
      file_size: input.fileSize ?? null,
      status: 'submitted',
      submitted_at: new Date().toISOString(),
    })
    .select('*')
    .single();
  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'submission.created',
    resourceType: 'submission',
    resourceId: data.id,
    metadata: { assignmentId: data.assignment_id, hasFile: Boolean(storagePath) },
  });

  return { submission: data, ...(upload ? { upload } : {}) };
}

export async function reviewSubmission(
  context: AuthContext,
  submissionId: string,
  input: SubmissionReviewInput,
): Promise<SubmissionRow> {
  const client = await getClient();
  const { data: existing, error: readError } = await client
    .from('submissions')
    .select('*')
    .eq('id', submissionId)
    .maybeSingle();
  if (readError) fail('learn.error.loadFailed', readError);
  if (!existing) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  requireTenantPermission(context, existing.tenant_id, 'assignment:write');
  const classScope = existing.class_id
    ? (await loadClassScope(client, [existing.class_id])).get(existing.class_id)
    : undefined;
  if (!canReadSubmissionRecord(context, existing, classScope)) {
    throw new ApiError(403, 'forbidden', 'learn.error.submissionDenied');
  }

  const { data, error } = await client
    .from('submissions')
    .update({
      status: input.status,
      ...(input.feedback !== undefined ? { feedback: input.feedback } : {}),
      ...(input.score !== undefined ? { score: input.score } : {}),
      reviewed_by: context.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', submissionId)
    .select('*')
    .single();
  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'submission.reviewed',
    resourceType: 'submission',
    resourceId: data.id,
    metadata: { status: data.status, studentId: data.student_id },
  });

  return data;
}

export async function getSubmissionDownloadUrl(
  context: AuthContext,
  submissionId: string,
): Promise<{ url: string; expiresIn: number }> {
  const client = await getClient();
  const { data: submission, error } = await client
    .from('submissions')
    .select('*')
    .eq('id', submissionId)
    .maybeSingle();
  if (error) fail('learn.error.loadFailed', error);
  if (!submission) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  requireTenantPermission(context, submission.tenant_id, 'assignment:read');
  const classScope = submission.class_id
    ? (await loadClassScope(client, [submission.class_id])).get(submission.class_id)
    : undefined;
  if (!canReadSubmissionRecord(context, submission, classScope)) {
    throw new ApiError(403, 'forbidden', 'learn.error.submissionDenied');
  }
  if (!submission.storage_path) {
    throw new ApiError(404, 'not_found', 'learn.error.notFound');
  }

  const signed = await getAdminClient()
    .storage.from(SUBMISSIONS_BUCKET)
    .createSignedUrl(submission.storage_path, DOWNLOAD_TTL_SECONDS);
  if (signed.error || !signed.data) {
    fail('learn.error.submissionUploadFailed', signed.error ?? new Error('no download url'));
  }

  await appendAuditEvent({
    tenantId: submission.tenant_id,
    actorUserId: context.userId,
    action: 'submission.download_url.created',
    resourceType: 'submission',
    resourceId: submission.id,
  });

  return { url: signed.data.signedUrl, expiresIn: DOWNLOAD_TTL_SECONDS };
}
