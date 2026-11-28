import 'server-only';

import { ApiError } from '@/lib/api/errors';
import {
  appendAuditEvent,
  requireTenantPermission,
  type AuthContext,
} from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/server';
import type { Json, Tables } from '@/types/database';
import type {
  ContentStatus,
  CourseCreateInput,
  CourseLocalizationInput,
  CourseUpdateInput,
  LessonCreateInput,
  LessonUpdateInput,
  ModuleCreateInput,
} from './validation';

type LearnClient = NonNullable<Awaited<ReturnType<typeof createClient>>>;

export type CourseRow = Tables<'courses'>;
export type ModuleRow = Tables<'modules'>;
export type LessonRow = Tables<'lessons'>;

export type CourseTree = {
  course: CourseRow;
  modules: Array<ModuleRow & { lessons: LessonRow[] }>;
};

async function getClient(): Promise<LearnClient> {
  const client = await createClient();
  if (!client) {
    throw new ApiError(503, 'auth_unavailable', 'error.generic');
  }
  return client;
}

function fail(messageKey: 'learn.error.loadFailed' | 'learn.error.saveFailed', error: { message: string }): never {
  throw new ApiError(500, 'database_error', messageKey, { detail: error.message });
}

export async function listCourses(
  context: AuthContext,
  tenantId: string,
  status?: ContentStatus,
): Promise<CourseRow[]> {
  requireTenantPermission(context, tenantId, 'course:read');

  let query = (await getClient())
    .from('courses')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });
  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) fail('learn.error.loadFailed', error);
  return data ?? [];
}

export async function createCourse(
  context: AuthContext,
  input: CourseCreateInput,
): Promise<CourseRow> {
  requireTenantPermission(context, input.tenantId, 'course:write');

  const { data, error } = await (await getClient())
    .from('courses')
    .insert({
      tenant_id: input.tenantId,
      branch_id: input.branchId ?? null,
      title: input.title,
      slug: input.slug,
      description: input.description ?? null,
      locale: input.locale,
      status: input.status,
      owner_user_id: context.userId,
    })
    .select('*')
    .single();

  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'course.created',
    resourceType: 'course',
    resourceId: data.id,
    metadata: { slug: data.slug, status: data.status },
  });

  return data;
}

export async function getCourse(context: AuthContext, courseId: string): Promise<CourseRow> {
  const { data, error } = await (await getClient())
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .maybeSingle();

  if (error) fail('learn.error.loadFailed', error);
  if (!data) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  requireTenantPermission(context, data.tenant_id, 'course:read');
  return data;
}

export async function updateCourse(
  context: AuthContext,
  courseId: string,
  input: CourseUpdateInput,
): Promise<CourseRow> {
  const existing = await getCourse(context, courseId);
  requireTenantPermission(context, existing.tenant_id, 'course:write');

  const { data, error } = await (await getClient())
    .from('courses')
    .update({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.branchId !== undefined ? { branch_id: input.branchId } : {}),
      ...(input.locale !== undefined ? { locale: input.locale } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    })
    .eq('id', courseId)
    .select('*')
    .single();

  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'course.updated',
    resourceType: 'course',
    resourceId: data.id,
    metadata: { status: data.status },
  });

  return data;
}

export async function upsertCourseLocalization(
  context: AuthContext,
  input: CourseLocalizationInput,
): Promise<Tables<'course_localizations'>> {
  const course = await getCourse(context, input.courseId);
  requireTenantPermission(context, course.tenant_id, 'course:write');

  const { data, error } = await (await getClient())
    .from('course_localizations')
    .upsert(
      {
        course_id: input.courseId,
        locale: input.locale,
        title: input.title,
        description: input.description ?? null,
      },
      { onConflict: 'course_id,locale' },
    )
    .select('*')
    .single();

  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));
  return data;
}

export async function createModule(
  context: AuthContext,
  input: ModuleCreateInput,
): Promise<ModuleRow> {
  requireTenantPermission(context, input.tenantId, 'course:write');

  const { data: course, error: courseError } = await (await getClient())
    .from('courses')
    .select('id, tenant_id')
    .eq('id', input.courseId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (courseError) fail('learn.error.loadFailed', courseError);
  if (!course) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  const { data, error } = await (await getClient())
    .from('modules')
    .insert({
      tenant_id: input.tenantId,
      course_id: input.courseId,
      title: input.title,
      description: input.description ?? null,
      position: input.position,
      status: input.status,
    })
    .select('*')
    .single();

  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'module.created',
    resourceType: 'module',
    resourceId: data.id,
    metadata: { courseId: data.course_id, position: data.position },
  });

  return data;
}

export async function createLesson(
  context: AuthContext,
  input: LessonCreateInput,
): Promise<LessonRow> {
  requireTenantPermission(context, input.tenantId, 'lesson:write');

  const { data: module, error: moduleError } = await (await getClient())
    .from('modules')
    .select('id, tenant_id, course_id')
    .eq('id', input.moduleId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (moduleError) fail('learn.error.loadFailed', moduleError);
  if (!module) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  const { data, error } = await (await getClient())
    .from('lessons')
    .insert({
      tenant_id: input.tenantId,
      module_id: input.moduleId,
      title: input.title,
      content_ref: input.contentRef ?? null,
      media_ref: input.mediaRef ?? null,
      position: input.position,
      duration_minutes: input.durationMinutes ?? null,
      accessibility_metadata: input.accessibilityMetadata as Json,
      status: input.status,
    })
    .select('*')
    .single();

  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'lesson.created',
    resourceType: 'lesson',
    resourceId: data.id,
    metadata: {
      moduleId: data.module_id,
      position: data.position,
      status: data.status,
    },
  });

  return data;
}

export async function updateLesson(
  context: AuthContext,
  lessonId: string,
  input: LessonUpdateInput,
): Promise<LessonRow> {
  const { data: existing, error: readError } = await (await getClient())
    .from('lessons')
    .select('*')
    .eq('id', lessonId)
    .maybeSingle();
  if (readError) fail('learn.error.loadFailed', readError);
  if (!existing) throw new ApiError(404, 'not_found', 'learn.error.notFound');
  requireTenantPermission(context, existing.tenant_id, 'lesson:write');

  const nextStatus = input.status ?? existing.status;
  const nextMetadata = (input.accessibilityMetadata ??
    existing.accessibility_metadata ??
    {}) as Record<string, Json>;
  const nextMediaRef =
    input.mediaRef !== undefined ? input.mediaRef : existing.media_ref;
  if (
    nextStatus === 'published' &&
    nextMediaRef &&
    !nextMetadata.captions &&
    !nextMetadata.transcript
  ) {
    throw new ApiError(400, 'validation_failed', 'learn.error.captionsRequired', {
      accessibilityMetadata: 'learn.error.captionsRequired',
    });
  }

  const { data, error } = await (await getClient())
    .from('lessons')
    .update({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.contentRef !== undefined ? { content_ref: input.contentRef } : {}),
      ...(input.mediaRef !== undefined ? { media_ref: input.mediaRef } : {}),
      ...(input.position !== undefined ? { position: input.position } : {}),
      ...(input.durationMinutes !== undefined
        ? { duration_minutes: input.durationMinutes }
        : {}),
      ...(input.accessibilityMetadata !== undefined
        ? { accessibility_metadata: input.accessibilityMetadata as Json }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    })
    .eq('id', lessonId)
    .select('*')
    .single();

  if (error || !data) fail('learn.error.saveFailed', error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: data.tenant_id,
    actorUserId: context.userId,
    action: 'lesson.updated',
    resourceType: 'lesson',
    resourceId: data.id,
    metadata: { status: data.status },
  });

  return data;
}

export async function getCourseTree(
  context: AuthContext,
  courseId: string,
): Promise<CourseTree> {
  const course = await getCourse(context, courseId);

  const { data: modules, error: moduleError } = await (await getClient())
    .from('modules')
    .select('*')
    .eq('course_id', courseId)
    .order('position', { ascending: true });
  if (moduleError) fail('learn.error.loadFailed', moduleError);

  const moduleRows = modules ?? [];
  if (moduleRows.length === 0) return { course, modules: [] };

  const { data: lessons, error: lessonError } = await (await getClient())
    .from('lessons')
    .select('*')
    .in(
      'module_id',
      moduleRows.map((module) => module.id),
    )
    .order('position', { ascending: true });
  if (lessonError) fail('learn.error.loadFailed', lessonError);

  const lessonsByModule = new Map<string, LessonRow[]>();
  for (const lesson of lessons ?? []) {
    const group = lessonsByModule.get(lesson.module_id) ?? [];
    group.push(lesson);
    lessonsByModule.set(lesson.module_id, group);
  }

  return {
    course,
    modules: moduleRows.map((module) => ({
      ...module,
      lessons: lessonsByModule.get(module.id) ?? [],
    })),
  };
}
