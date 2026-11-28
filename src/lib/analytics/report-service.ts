import 'server-only';

import { ApiError } from '@/lib/api/errors';
import { hasTenantPermission, isTenantAdmin } from '@/lib/auth/authorization';
import { appendAuditEvent, type AuthContext } from '@/lib/auth/context';
import { rollupProgress } from '@/lib/learn/progress-rollup';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { ReportExportInput } from './validation';

export type StudentReport = {
  studentId: string;
  courses: Array<{
    courseId: string;
    title: string;
    percent: number;
    completedLessons: number;
    totalLessons: number;
  }>;
  submissions: { submitted: number; reviewed: number; other: number };
  assessmentResults: { pending: number; reviewed: number };
};

export type ClassReport = {
  classId: string;
  className: string;
  students: Array<{ studentId: string; averagePercent: number }>;
  averagePercent: number;
};

export type OrganizationReport = {
  tenantId: string;
  branchId: string | null;
  courseCount: number;
  classCount: number;
  activeEnrollments: number;
  submissions: number;
  reviewedResults: number;
  branches: Array<{ branchId: string; name: string; activeEnrollments: number }>;
};

type Client = NonNullable<Awaited<ReturnType<typeof createClient>>>;
type EnrollmentForReport = { student_id: string; course_id: string };
type CoursePercent = {
  studentId: string;
  courseId: string;
  percent: number;
  completedLessons: number;
  totalLessons: number;
};

async function getClient(): Promise<Client> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  return client;
}

function fail(error: { message: string }): never {
  throw new ApiError(500, 'database_error', 'error.generic', { detail: error.message });
}

function assertCanRead(context: AuthContext, tenantId: string): void {
  if (
    !context.cmsAdmin &&
    !isTenantAdmin(context, tenantId) &&
    !hasTenantPermission(context, tenantId, 'analytics:read')
  ) {
    throw new ApiError(403, 'forbidden', 'analytics.error.denied');
  }
}

function assertCanExport(context: AuthContext, tenantId: string): void {
  if (
    !context.cmsAdmin &&
    !isTenantAdmin(context, tenantId) &&
    !hasTenantPermission(context, tenantId, 'analytics:export')
  ) {
    throw new ApiError(403, 'forbidden', 'analytics.error.exportDenied');
  }
}

async function assertCanViewStudent(client: Client, tenantId: string, studentId: string): Promise<void> {
  const { data, error } = await client.rpc('can_view_student', {
    p_tenant: tenantId,
    p_student: studentId,
  });
  if (error) fail(error);
  if (!data) throw new ApiError(403, 'forbidden', 'analytics.error.denied');
}

async function assertCanAccessClass(client: Client, tenantId: string, classId: string): Promise<void> {
  const { data, error } = await client.rpc('can_access_class', {
    p_tenant: tenantId,
    p_class: classId,
  });
  if (error) fail(error);
  if (!data) throw new ApiError(403, 'forbidden', 'analytics.error.denied');
}

/** Percentages are always derived from published lessons only. */
async function coursePercents(
  tenantId: string,
  enrollments: EnrollmentForReport[],
  studentIds: string[],
): Promise<CoursePercent[]> {
  const admin = getAdminClient();
  const courseIds = [...new Set(enrollments.map((row) => row.course_id))];
  if (courseIds.length === 0 || studentIds.length === 0) return [];

  const [modulesResult, progressResult] = await Promise.all([
    admin
      .from('modules')
      .select('id, course_id, title, position')
      .in('course_id', courseIds)
      .eq('status', 'published'),
    admin
      .from('progress_records')
      .select('student_id, course_id, lesson_id')
      .eq('tenant_id', tenantId)
      .in('student_id', studentIds)
      .eq('status', 'completed'),
  ]);
  for (const result of [modulesResult, progressResult]) {
    if (result.error) fail(result.error);
  }

  const modules = modulesResult.data ?? [];
  const moduleIds = modules.map((module) => module.id);
  const lessonsResult = moduleIds.length
    ? await admin
        .from('lessons')
        .select('id, module_id, title, position')
        .in('module_id', moduleIds)
        .eq('status', 'published')
    : { data: [], error: null };
  if (lessonsResult.error) fail(lessonsResult.error);

  const completedByStudentCourse = new Map<string, string[]>();
  for (const row of progressResult.data ?? []) {
    const key = `${row.student_id}:${row.course_id}`;
    const list = completedByStudentCourse.get(key) ?? [];
    list.push(row.lesson_id);
    completedByStudentCourse.set(key, list);
  }

  return enrollments.flatMap((enrollment) => {
    const courseModules = modules.filter((module) => module.course_id === enrollment.course_id);
    const rollup = rollupProgress(
      enrollment.course_id,
      enrollment.student_id,
      courseModules,
      (lessonsResult.data ?? []).filter((lesson) =>
        courseModules.some((module) => module.id === lesson.module_id),
      ),
      completedByStudentCourse.get(`${enrollment.student_id}:${enrollment.course_id}`) ?? [],
    );
    return [{
      studentId: enrollment.student_id,
      courseId: enrollment.course_id,
      percent: rollup.percent,
      completedLessons: rollup.completedLessons,
      totalLessons: rollup.totalLessons,
    }];
  });
}

export async function getStudentReport(
  context: AuthContext,
  tenantId: string,
  studentId: string,
): Promise<StudentReport> {
  assertCanRead(context, tenantId);
  const client = await getClient();
  await assertCanViewStudent(client, tenantId, studentId);

  const admin = getAdminClient();
  const [enrollmentsResult, submissionsResult, attemptsResult] = await Promise.all([
    admin
      .from('enrollments')
      .select('course_id, student_id')
      .eq('tenant_id', tenantId)
      .eq('student_id', studentId)
      .eq('status', 'active'),
    admin.from('submissions').select('status').eq('tenant_id', tenantId).eq('student_id', studentId),
    admin.from('assessment_attempts').select('id').eq('tenant_id', tenantId).eq('student_id', studentId),
  ]);
  for (const result of [enrollmentsResult, submissionsResult, attemptsResult]) {
    if (result.error) fail(result.error);
  }

  const enrollments = enrollmentsResult.data ?? [];
  const percents = await coursePercents(tenantId, enrollments, [studentId]);
  const courseIds = [...new Set(enrollments.map((row) => row.course_id))];
  const coursesResult = courseIds.length
    ? await admin.from('courses').select('id, title').in('id', courseIds)
    : { data: [], error: null };
  if (coursesResult.error) fail(coursesResult.error);

  const titleById = new Map((coursesResult.data ?? []).map((course) => [course.id, course.title]));
  const byCourse = new Map(percents.map((item) => [item.courseId, item]));
  const courses = courseIds.flatMap((courseId) => {
    const title = titleById.get(courseId);
    if (!title) return [];
    const rollup = byCourse.get(courseId);
    return [{
      courseId,
      title,
      percent: rollup?.percent ?? 0,
      completedLessons: rollup?.completedLessons ?? 0,
      totalLessons: rollup?.totalLessons ?? 0,
    }];
  });

  const attemptIds = (attemptsResult.data ?? []).map((row) => row.id);
  const resultsResult = attemptIds.length
    ? await admin.from('assessment_results').select('review_status').in('attempt_id', attemptIds)
    : { data: [], error: null };
  if (resultsResult.error) fail(resultsResult.error);

  const submissions = submissionsResult.data ?? [];
  const results = resultsResult.data ?? [];
  return {
    studentId,
    courses,
    submissions: {
      submitted: submissions.filter((row) => row.status === 'submitted').length,
      reviewed: submissions.filter((row) => row.status === 'reviewed').length,
      other: submissions.filter((row) => row.status !== 'submitted' && row.status !== 'reviewed').length,
    },
    assessmentResults: {
      pending: results.filter((row) => row.review_status === 'pending').length,
      reviewed: results.filter((row) => row.review_status === 'reviewed').length,
    },
  };
}

export async function getClassReport(
  context: AuthContext,
  tenantId: string,
  classId: string,
): Promise<ClassReport> {
  assertCanRead(context, tenantId);
  const client = await getClient();
  await assertCanAccessClass(client, tenantId, classId);

  const admin = getAdminClient();
  const [classResult, enrollmentsResult] = await Promise.all([
    admin
      .from('classes')
      .select('id, name')
      .eq('id', classId)
      .eq('tenant_id', tenantId)
      .maybeSingle(),
    admin
      .from('enrollments')
      .select('student_id, course_id')
      .eq('tenant_id', tenantId)
      .eq('class_id', classId)
      .eq('status', 'active'),
  ]);
  if (classResult.error) fail(classResult.error);
  if (enrollmentsResult.error) fail(enrollmentsResult.error);
  if (!classResult.data) throw new ApiError(404, 'not_found', 'error.generic');

  const enrollments = enrollmentsResult.data ?? [];
  const studentIds = [...new Set(enrollments.map((row) => row.student_id))];
  const percents = await coursePercents(tenantId, enrollments, studentIds);
  const byStudent = new Map<string, number[]>();
  for (const item of percents) {
    const values = byStudent.get(item.studentId) ?? [];
    values.push(item.percent);
    byStudent.set(item.studentId, values);
  }
  const students = studentIds.map((studentId) => {
    const values = byStudent.get(studentId) ?? [];
    const average = values.length
      ? Math.round(values.reduce((total, value) => total + value, 0) / values.length)
      : 0;
    return { studentId, averagePercent: average };
  });
  const averagePercent = students.length
    ? Math.round(students.reduce((total, item) => total + item.averagePercent, 0) / students.length)
    : 0;

  return { classId, className: classResult.data.name, students, averagePercent };
}

export async function getOrganizationReport(
  context: AuthContext,
  tenantId: string,
  branchId?: string,
): Promise<OrganizationReport> {
  assertCanRead(context, tenantId);
  if (!context.cmsAdmin && !isTenantAdmin(context, tenantId)) {
    throw new ApiError(403, 'forbidden', 'analytics.error.denied');
  }

  const admin = getAdminClient();
  const [coursesResult, classesResult, enrollmentsResult, branchesResult, submissionsResult, resultsResult] =
    await Promise.all([
      admin.from('courses').select('id').eq('tenant_id', tenantId),
      admin.from('classes').select('id, branch_id').eq('tenant_id', tenantId),
      admin
        .from('enrollments')
        .select('id, class_id')
        .eq('tenant_id', tenantId)
        .eq('status', 'active'),
      admin.from('branches').select('id, name').eq('tenant_id', tenantId),
      admin.from('submissions').select('id').eq('tenant_id', tenantId),
      admin.from('assessment_results').select('id, review_status').eq('tenant_id', tenantId),
    ]);
  for (const result of [
    coursesResult,
    classesResult,
    enrollmentsResult,
    branchesResult,
    submissionsResult,
    resultsResult,
  ]) {
    if (result.error) fail(result.error);
  }

  const classById = new Map((classesResult.data ?? []).map((row) => [row.id, row]));
  const inBranch = (row: { class_id: string | null }) =>
    !branchId || (row.class_id !== null && classById.get(row.class_id)?.branch_id === branchId);
  const enrollments = (enrollmentsResult.data ?? []).filter(inBranch);
  const classCount = branchId
    ? (classesResult.data ?? []).filter((row) => row.branch_id === branchId).length
    : (classesResult.data ?? []).length;

  const branches = (branchesResult.data ?? []).map((branch) => ({
    branchId: branch.id,
    name: branch.name,
    activeEnrollments: (enrollmentsResult.data ?? []).filter((row) =>
      row.class_id !== null && classById.get(row.class_id)?.branch_id === branch.id,
    ).length,
  }));

  return {
    tenantId,
    branchId: branchId ?? null,
    courseCount: (coursesResult.data ?? []).length,
    classCount,
    activeEnrollments: enrollments.length,
    submissions: (submissionsResult.data ?? []).length,
    reviewedResults: (resultsResult.data ?? []).filter((row) => row.review_status === 'reviewed').length,
    branches,
  };
}

function csvCell(value: string | number | null): string {
  const text = value === null ? '' : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function toCsv(rows: Array<Array<string | number | null>>): string {
  const body = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  return `\uFEFF${body}\r\n`;
}

/** CSV headers are stable machine identifiers so data files never drift with UI copy. */
export async function createReportExport(
  context: AuthContext,
  input: ReportExportInput,
): Promise<{ exportId: string; filename: string; csv: string; rowCount: number }> {
  assertCanExport(context, input.tenantId);

  let rows: Array<Array<string | number | null>>;
  let filename: string;
  if (input.scopeType === 'student' && input.scopeId) {
    const report = await getStudentReport(context, input.tenantId, input.scopeId);
    rows = [
      ['course_id', 'percent'],
      ...report.courses.map((course) => [course.courseId, course.percent]),
    ];
    filename = `student-report-${input.scopeId}.csv`;
  } else if (input.scopeType === 'class' && input.scopeId) {
    const report = await getClassReport(context, input.tenantId, input.scopeId);
    rows = [
      ['student_id', 'average_percent'],
      ...report.students.map((student) => [student.studentId, student.averagePercent]),
    ];
    filename = `class-report-${input.scopeId}.csv`;
  } else {
    const report = await getOrganizationReport(context, input.tenantId, input.branchId);
    rows = [
      ['branch_id', 'branch_name', 'active_enrollments'],
      ...report.branches.map((branch) => [branch.branchId, branch.name, branch.activeEnrollments]),
      ['', 'courses', report.courseCount],
      ['', 'classes', report.classCount],
      ['', 'active_enrollments', report.activeEnrollments],
      ['', 'submissions', report.submissions],
      ['', 'reviewed_results', report.reviewedResults],
    ];
    filename = `organization-report-${input.branchId ?? input.tenantId}.csv`;
  }

  const csv = toCsv(rows);
  const rowCount = Math.max(0, rows.length - 1);
  const admin = getAdminClient();
  const { data, error } = await admin
    .from('report_exports')
    .insert({
      tenant_id: input.tenantId,
      requested_by: context.userId,
      scope_type: input.scopeType,
      scope_id: input.scopeId ?? null,
      branch_id: input.branchId ?? null,
      status: 'ready',
      row_count: rowCount,
    })
    .select('id')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'analytics.export.generated',
    resourceType: 'report_export',
    resourceId: data.id,
    metadata: {
      scope_type: input.scopeType,
      scope_id: input.scopeId ?? null,
      row_count: rowCount,
    },
  });

  return { exportId: data.id, filename, csv, rowCount };
}
