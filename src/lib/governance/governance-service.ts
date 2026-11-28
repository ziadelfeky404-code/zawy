import 'server-only';

import type { TranslationKey } from '@/i18n';
import { ApiError } from '@/lib/api/errors';
import { hasTenantPermission, isTenantAdmin } from '@/lib/auth/authorization';
import {
  appendAuditEvent,
  requireTenantPermission,
  type AuthContext,
} from '@/lib/auth/context';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { Tables } from '@/types/database';
import type {
  ConsentInput,
  GuardianInput,
  GuardianLinkInput,
  PrivacyRequestInput,
} from './validation';

export type StudentProfileRow = Tables<'student_profiles'>;
export type GuardianRow = Tables<'guardians'>;
export type StudentGuardianRow = Tables<'student_guardians'>;
export type ConsentRecordRow = Tables<'consent_records'>;
export type PrivacyRequestRow = Tables<'privacy_requests'>;

type Client = NonNullable<Awaited<ReturnType<typeof createClient>>>;

async function getClient(): Promise<Client> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  return client;
}

function fail(error: { message: string }, key: TranslationKey = 'error.generic'): never {
  throw new ApiError(500, 'database_error', key, { detail: error.message });
}

async function assertCanViewStudent(
  client: Client,
  tenantId: string,
  studentId: string,
): Promise<void> {
  const { data, error } = await client.rpc('can_view_student', {
    p_tenant: tenantId,
    p_student: studentId,
  });
  if (error) fail(error);
  if (!data) throw new ApiError(403, 'forbidden', 'governance.error.denied');
}

async function getGuardianLink(
  client: Client,
  context: AuthContext,
  studentId: string,
): Promise<StudentGuardianRow | null> {
  const { data: guardians, error: guardianError } = await client
    .from('guardians')
    .select('id')
    .eq('user_id', context.userId)
    .eq('is_active', true);
  if (guardianError) fail(guardianError);
  const ids = (guardians ?? []).map((item) => item.id);
  if (ids.length === 0) return null;

  const { data, error } = await client
    .from('student_guardians')
    .select('*')
    .eq('student_id', studentId)
    .in('guardian_id', ids)
    .maybeSingle();
  if (error) fail(error);
  return data ?? null;
}

function canReadSensitive(
  context: AuthContext,
  tenantId: string,
  flag: 'can_view_progress' | 'can_view_consent',
  link: StudentGuardianRow | null,
): boolean {
  if (isTenantAdmin(context, tenantId)) return true;
  if (hasTenantPermission(context, tenantId, 'student:read')) return true;
  return link?.[flag] === true;
}

async function assertActiveMember(client: Client, tenantId: string, userId: string) {
  const { data, error } = await client
    .from('organization_members')
    .select('user_id')
    .eq('tenant_id', tenantId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (error) fail(error);
  if (!data) throw new ApiError(403, 'forbidden', 'governance.error.denied');
}

export async function listOwnGuardians(context: AuthContext): Promise<GuardianRow[]> {
  const client = await getClient();
  const { data, error } = await client
    .from('guardians')
    .select('*')
    .eq('user_id', context.userId)
    .order('created_at', { ascending: false });
  if (error) fail(error);
  return data ?? [];
}

export async function listLinkedStudents(context: AuthContext): Promise<StudentGuardianRow[]> {
  const client = await getClient();
  const { data: guardians, error } = await client
    .from('guardians')
    .select('id')
    .eq('user_id', context.userId)
    .eq('is_active', true);
  if (error) fail(error);
  const ids = (guardians ?? []).map((item) => item.id);
  if (ids.length === 0) return [];

  const { data, error: linkError } = await client
    .from('student_guardians')
    .select('*')
    .in('guardian_id', ids)
    .order('created_at', { ascending: false });
  if (linkError) fail(linkError);
  return data ?? [];
}

export async function getStudentProfile(
  context: AuthContext,
  tenantId: string,
  studentId: string,
): Promise<StudentProfileRow | null> {
  const client = await getClient();
  await assertCanViewStudent(client, tenantId, studentId);
  const link = await getGuardianLink(client, context, studentId);
  if (!canReadSensitive(context, tenantId, 'can_view_progress', link)) {
    throw new ApiError(403, 'forbidden', 'governance.error.denied');
  }
  const { data, error } = await client
    .from('student_profiles')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('student_id', studentId)
    .maybeSingle();
  if (error) fail(error);
  return data;
}

export async function upsertStudentProfile(
  context: AuthContext,
  tenantId: string,
  studentId: string,
  input: {
    gradeLevel?: string | null;
    locale?: 'ar' | 'en';
    timezone?: string;
    educationalContext?: string | null;
  },
): Promise<StudentProfileRow> {
  const isSelf = context.userId === studentId;
  if (!isSelf) requireTenantPermission(context, tenantId, 'governance:write');
  const client = await getClient();
  await assertActiveMember(client, tenantId, studentId);

  const admin = getAdminClient();
  const { data, error } = await admin
    .from('student_profiles')
    .upsert(
      {
        tenant_id: tenantId,
        student_id: studentId,
        grade_level: input.gradeLevel ?? null,
        locale: input.locale ?? 'ar',
        timezone: input.timezone ?? 'Africa/Cairo',
        educational_context: input.educationalContext ?? null,
      },
      { onConflict: 'tenant_id,student_id' },
    )
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId,
    actorUserId: context.userId,
    action: isSelf ? 'student_profile.updated_self' : 'student_profile.updated',
    resourceType: 'student_profile',
    resourceId: data.id,
  });
  return data;
}

export async function listConsentRecords(
  context: AuthContext,
  tenantId: string,
  studentId: string,
): Promise<ConsentRecordRow[]> {
  const client = await getClient();
  await assertCanViewStudent(client, tenantId, studentId);
  const link = await getGuardianLink(client, context, studentId);
  if (!canReadSensitive(context, tenantId, 'can_view_consent', link)) {
    throw new ApiError(403, 'forbidden', 'governance.error.denied');
  }
  const { data, error } = await client
    .from('consent_records')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (error) fail(error);
  return data ?? [];
}

export async function createGuardian(
  context: AuthContext,
  input: GuardianInput,
): Promise<GuardianRow> {
  requireTenantPermission(context, input.tenantId, 'governance:write');
  const client = await getClient();
  await assertActiveMember(client, input.tenantId, input.userId);

  const admin = getAdminClient();
  const { data, error } = await admin
    .from('guardians')
    .upsert(
      {
        tenant_id: input.tenantId,
        user_id: input.userId,
        relationship: input.relationship,
        is_active: true,
      },
      { onConflict: 'tenant_id,user_id' },
    )
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'guardian.upserted',
    resourceType: 'guardian',
    resourceId: data.id,
    metadata: { relationship: input.relationship },
  });
  return data;
}

export async function linkGuardian(
  context: AuthContext,
  studentId: string,
  input: GuardianLinkInput,
): Promise<StudentGuardianRow> {
  requireTenantPermission(context, input.tenantId, 'governance:write');
  const client = await getClient();
  await assertActiveMember(client, input.tenantId, studentId);

  const { data: guardian, error: guardianError } = await client
    .from('guardians')
    .select('id, tenant_id')
    .eq('id', input.guardianId)
    .eq('tenant_id', input.tenantId)
    .eq('is_active', true)
    .maybeSingle();
  if (guardianError) fail(guardianError);
  if (!guardian) throw new ApiError(403, 'forbidden', 'governance.error.denied');

  const admin = getAdminClient();
  const { data, error } = await admin
    .from('student_guardians')
    .upsert({
      student_id: studentId,
      guardian_id: guardian.id,
      tenant_id: input.tenantId,
      can_view_progress: input.canViewProgress,
      can_view_consent: input.canViewConsent,
      can_message: input.canMessage,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'guardian.linked',
    resourceType: 'student_guardian',
    resourceId: studentId,
    metadata: { guardian_id: guardian.id },
  });
  return data;
}

export async function listGuardianLinks(
  context: AuthContext,
  tenantId: string,
  studentId: string,
): Promise<StudentGuardianRow[]> {
  const client = await getClient();
  await assertCanViewStudent(client, tenantId, studentId);
  const { data, error } = await client
    .from('student_guardians')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('student_id', studentId);
  if (error) fail(error);
  return data ?? [];
}

export async function createConsent(
  context: AuthContext,
  input: ConsentInput,
): Promise<ConsentRecordRow> {
  requireTenantPermission(context, input.tenantId, 'consent:write');
  const client = await getClient();
  await assertActiveMember(client, input.tenantId, input.studentId);

  let guardianId: string | null = null;
  if (input.guardianId) {
    const { data, error } = await client
      .from('guardians')
      .select('id')
      .eq('id', input.guardianId)
      .eq('tenant_id', input.tenantId)
      .eq('is_active', true)
      .maybeSingle();
    if (error) fail(error);
    if (!data) throw new ApiError(403, 'forbidden', 'governance.error.denied');
    guardianId = data.id;
  }

  const now = new Date().toISOString();
  const admin = getAdminClient();
  const { data, error } = await admin
    .from('consent_records')
    .insert({
      tenant_id: input.tenantId,
      student_id: input.studentId,
      guardian_id: guardianId,
      purpose: input.purpose,
      purpose_version: input.purposeVersion,
      status: input.status,
      granted_at: input.status === 'granted' ? now : null,
      recorded_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'consent.recorded',
    resourceType: 'consent_record',
    resourceId: data.id,
    metadata: { purpose: input.purpose, version: input.purposeVersion, status: input.status },
  });
  return data;
}

export async function withdrawConsent(
  context: AuthContext,
  consentId: string,
  tenantId: string,
): Promise<ConsentRecordRow> {
  requireTenantPermission(context, tenantId, 'consent:write');
  const client = await getClient();
  const { data: existing, error: lookupError } = await client
    .from('consent_records')
    .select('id, status')
    .eq('id', consentId)
    .eq('tenant_id', tenantId)
    .maybeSingle();
  if (lookupError) fail(lookupError);
  if (!existing || existing.status !== 'granted') {
    throw new ApiError(409, 'invalid_transition', 'governance.error.consentTransition');
  }

  const admin = getAdminClient();
  const { data, error } = await admin
    .from('consent_records')
    .update({ status: 'withdrawn', withdrawn_at: new Date().toISOString() })
    .eq('id', consentId)
    .eq('tenant_id', tenantId)
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId,
    actorUserId: context.userId,
    action: 'consent.withdrawn',
    resourceType: 'consent_record',
    resourceId: consentId,
  });
  return data;
}

export async function createPrivacyRequest(
  context: AuthContext,
  input: PrivacyRequestInput,
): Promise<PrivacyRequestRow> {
  if (input.tenantId) {
    const client = await getClient();
    await assertActiveMember(client, input.tenantId, context.userId);
  }
  const admin = getAdminClient();
  const { data, error } = await admin
    .from('privacy_requests')
    .insert({
      tenant_id: input.tenantId ?? null,
      subject_user_id: context.userId,
      request_type: input.requestType,
      status: 'pending',
      requested_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId ?? null,
    actorUserId: context.userId,
    action: 'privacy_request.created',
    resourceType: 'privacy_request',
    resourceId: data.id,
    metadata: { request_type: input.requestType },
  });
  return data;
}

export async function listPrivacyRequests(
  context: AuthContext,
  tenantId?: string,
): Promise<PrivacyRequestRow[]> {
  const client = await getClient();
  let query = client.from('privacy_requests').select('*').order('created_at', { ascending: false });
  const privileged = isTenantAdmin(context, tenantId ?? '');
  if (!privileged) query = query.eq('subject_user_id', context.userId);
  if (tenantId) query = query.eq('tenant_id', tenantId);
  const { data, error } = await query;
  if (error) fail(error);
  return data ?? [];
}

export async function reviewPrivacyRequest(
  context: AuthContext,
  requestId: string,
  tenantId: string,
  status: 'completed' | 'rejected',
): Promise<PrivacyRequestRow> {
  if (!isTenantAdmin(context, tenantId)) {
    requireTenantPermission(context, tenantId, 'privacy:write');
  }
  const client = await getClient();
  const { data: existing, error: lookupError } = await client
    .from('privacy_requests')
    .select('id, status')
    .eq('id', requestId)
    .eq('tenant_id', tenantId)
    .maybeSingle();
  if (lookupError) fail(lookupError);
  if (!existing || existing.status === 'completed' || existing.status === 'rejected') {
    throw new ApiError(409, 'invalid_transition', 'governance.error.requestDenied');
  }

  const admin = getAdminClient();
  const { data, error } = await admin
    .from('privacy_requests')
    .update({
      status,
      reviewed_by: context.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', requestId)
    .eq('tenant_id', tenantId)
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId,
    actorUserId: context.userId,
    action: 'privacy_request.reviewed',
    resourceType: 'privacy_request',
    resourceId: requestId,
    metadata: { status },
  });
  return data;
}

/**
 * AC-PRIV-02: generates a synthetic-data-testable export bundle from the
 * governance-owned tables. Physical deletion is intentionally not performed
 * here; AC-GOV-05 requires legal sign-off before destructive processing.
 */
export async function buildDataExport(
  context: AuthContext,
  tenantId: string,
  userId: string,
): Promise<Record<string, unknown>> {
  if (context.userId !== userId && !isTenantAdmin(context, tenantId)) {
    throw new ApiError(403, 'forbidden', 'governance.error.denied');
  }
  const client = await getClient();
  const [profile, consent, links, requests] = await Promise.all([
    client
      .from('student_profiles')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('student_id', userId)
      .maybeSingle(),
    client
      .from('consent_records')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('student_id', userId),
    client.from('student_guardians').select('*').eq('student_id', userId),
    client
      .from('privacy_requests')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('subject_user_id', userId),
  ]);
  if (profile.error) fail(profile.error);
  if (consent.error) fail(consent.error);
  if (links.error) fail(links.error);
  if (requests.error) fail(requests.error);

  await appendAuditEvent({
    tenantId,
    actorUserId: context.userId,
    action: 'privacy.export.generated',
    resourceType: 'privacy_request',
    resourceId: userId,
  });
  return {
    generated_at: new Date().toISOString(),
    student_profile: profile.data ?? null,
    consent_records: consent.data ?? [],
    guardian_links: links.data ?? [],
    privacy_requests: requests.data ?? [],
  };
}
