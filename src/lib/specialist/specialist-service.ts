import 'server-only';

import { ApiError } from '@/lib/api/errors';
import { hasTenantPermission, isTenantAdmin } from '@/lib/auth/authorization';
import { appendAuditEvent, type AuthContext } from '@/lib/auth/context';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { Tables } from '@/types/database';

type GoalProgressRow = Tables<'goal_progress'>;
type InterventionRow = Tables<'interventions'>;
type LearningGoalRow = Tables<'learning_goals'>;
type SpecialistGrantRow = Tables<'specialist_grants'>;
type SpecialistNoteRow = Tables<'specialist_notes'>;
type StudentProfileRow = Tables<'student_profiles'>;
import type {
  GoalProgressInput,
  GrantInput,
  InterventionInput,
  LearningGoalInput,
  SpecialistNoteInput,
} from './validation';

export type AssignedStudent = {
  studentId: string;
  tenantId: string;
  displayName: string;
  expiresAt: string;
  canViewProfile: boolean;
  canWriteNotes: boolean;
  canWriteGoals: boolean;
};

export type SpecialistSummary = {
  capabilities: { canViewProfile: boolean; canWriteNotes: boolean; canWriteGoals: boolean };
  profile: StudentProfileRow | null;
  grants: SpecialistGrantRow[];
  goals: Array<{ goal: LearningGoalRow; progress: GoalProgressRow[] }>;
  notes: SpecialistNoteRow[];
  interventions: InterventionRow[];
};

type Area = 'profile' | 'notes' | 'goals';

function fail(error: { message: string }): never {
  throw new ApiError(500, 'database_error', 'error.generic', { detail: error.message });
}

function canManageGrants(context: AuthContext, tenantId: string): boolean {
  return (
    context.cmsAdmin ||
    isTenantAdmin(context, tenantId) ||
    hasTenantPermission(context, tenantId, 'governance:write')
  );
}

async function assertActiveMembers(tenantId: string, userIds: string[]): Promise<void> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return;
  const { data, error } = await getAdminClient()
    .from('organization_members')
    .select('user_id')
    .eq('tenant_id', tenantId)
    .eq('status', 'active')
    .in('user_id', ids);
  if (error) fail(error);
  if ((data ?? []).length !== ids.length) {
    throw new ApiError(403, 'forbidden', 'specialist.error.noGrant');
  }
}

async function activeGrant(
  context: AuthContext,
  tenantId: string,
  studentId: string,
): Promise<SpecialistGrantRow | null> {
  const { data, error } = await getAdminClient()
    .from('specialist_grants')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('student_id', studentId)
    .eq('specialist_id', context.userId)
    .eq('status', 'active')
    .gt('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) fail(error);
  return data ?? null;
}

function assertCapability(grant: SpecialistGrantRow | null, area: Area): void {
  if (!grant) throw new ApiError(403, 'forbidden', 'specialist.error.noGrant');
  if (new Date(grant.expires_at).getTime() <= Date.now()) {
    throw new ApiError(403, 'forbidden', 'specialist.error.expired');
  }
  const allowed =
    area === 'profile'
      ? grant.can_view_profile
      : area === 'notes'
        ? grant.can_write_notes
        : grant.can_write_goals;
  if (!allowed) throw new ApiError(403, 'forbidden', 'specialist.error.denied');
}

async function requireGrant(
  context: AuthContext,
  tenantId: string,
  studentId: string,
  area: Area,
): Promise<SpecialistGrantRow> {
  const grant = await activeGrant(context, tenantId, studentId);
  assertCapability(grant, area);
  return grant as SpecialistGrantRow;
}

export async function listAssignedStudents(context: AuthContext): Promise<AssignedStudent[]> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  const { data, error } = await client
    .from('specialist_grants')
    .select('*')
    .eq('specialist_id', context.userId)
    .eq('status', 'active')
    .gt('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: true });
  if (error) fail(error);

  const grants = data ?? [];
  if (grants.length === 0) return [];
  const studentIds = [...new Set(grants.map((grant) => grant.student_id))];
  const { data: profiles, error: profileError } = await getAdminClient()
    .from('user_profiles')
    .select('user_id, full_name')
    .in('user_id', studentIds);
  if (profileError) fail(profileError);
  const names = new Map((profiles ?? []).map((profile) => [profile.user_id, profile.full_name]));

  return grants.map((grant) => ({
    studentId: grant.student_id,
    tenantId: grant.tenant_id,
    displayName: names.get(grant.student_id) ?? grant.student_id,
    expiresAt: grant.expires_at,
    canViewProfile: grant.can_view_profile,
    canWriteNotes: grant.can_write_notes,
    canWriteGoals: grant.can_write_goals,
  }));
}

export async function getSpecialistSummary(
  context: AuthContext,
  tenantId: string,
  studentId: string,
): Promise<SpecialistSummary> {
  const admin = getAdminClient();
  const grant = await activeGrant(context, tenantId, studentId);
  if (!grant) {
    if (!isTenantAdmin(context, tenantId)) {
      throw new ApiError(403, 'forbidden', 'specialist.error.noGrant');
    }
    return {
      capabilities: { canViewProfile: true, canWriteNotes: false, canWriteGoals: false },
      profile: null,
      grants: [],
      goals: [],
      notes: [],
      interventions: [],
    };
  }
  const capabilities = {
    canViewProfile: grant.can_view_profile,
    canWriteNotes: grant.can_write_notes,
    canWriteGoals: grant.can_write_goals,
  };
  if (!capabilities.canViewProfile && !capabilities.canWriteNotes && !capabilities.canWriteGoals) {
    throw new ApiError(403, 'forbidden', 'specialist.error.denied');
  }
  const [grantsResult, profileResult, goalsResult, notesResult, interventionsResult] = await Promise.all([
    admin
      .from('specialist_grants')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('student_id', studentId)
      .eq('status', 'active')
      .gt('expires_at', new Date().toISOString()),
    capabilities.canViewProfile
      ? admin
          .from('student_profiles')
          .select('*')
          .eq('tenant_id', tenantId)
          .eq('student_id', studentId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    capabilities.canWriteGoals
      ? admin.from('learning_goals').select('*').eq('tenant_id', tenantId).eq('student_id', studentId)
      : Promise.resolve({ data: [], error: null }),
    capabilities.canWriteNotes
      ? admin.from('specialist_notes').select('*').eq('tenant_id', tenantId).eq('student_id', studentId).order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    capabilities.canWriteNotes
      ? admin.from('interventions').select('*').eq('tenant_id', tenantId).eq('student_id', studentId).order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);
  for (const result of [grantsResult, profileResult, goalsResult, notesResult, interventionsResult]) {
    if (result.error) fail(result.error);
  }

  const goals = goalsResult.data ?? [];
  const goalIds = goals.map((goal) => goal.id);
  const progressResult = goalIds.length
    ? await admin.from('goal_progress').select('*').in('goal_id', goalIds).order('created_at', { ascending: false })
    : { data: [], error: null };
  if (progressResult.error) fail(progressResult.error);

  return {
    capabilities,
    profile: profileResult.data,
    grants: grantsResult.data ?? [],
    goals: goals.map((goal) => ({
      goal,
      progress: (progressResult.data ?? []).filter((row) => row.goal_id === goal.id),
    })),
    notes: notesResult.data ?? [],
    interventions: interventionsResult.data ?? [],
  };
}

export async function createGrant(context: AuthContext, input: GrantInput): Promise<SpecialistGrantRow> {
  if (!canManageGrants(context, input.tenantId)) {
    throw new ApiError(403, 'forbidden', 'specialist.grant.denied');
  }
  const expiresAt = new Date(input.expiresAt);
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
    throw new ApiError(400, 'validation_failed', 'specialist.error.expired');
  }
  if (expiresAt.getTime() > Date.now() + 90 * 24 * 60 * 60 * 1000) {
    throw new ApiError(400, 'validation_failed', 'specialist.error.grantTooLong');
  }
  await assertActiveMembers(input.tenantId, [input.studentId, input.specialistId]);

  const admin = getAdminClient();
  const { data: existing, error: lookupError } = await admin
    .from('specialist_grants')
    .select('id')
    .eq('tenant_id', input.tenantId)
    .eq('student_id', input.studentId)
    .eq('specialist_id', input.specialistId)
    .eq('status', 'active')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (lookupError) fail(lookupError);
  if (existing) throw new ApiError(409, 'conflict', 'specialist.error.grantExists');

  const { data, error } = await admin
    .from('specialist_grants')
    .insert({
      tenant_id: input.tenantId,
      student_id: input.studentId,
      specialist_id: input.specialistId,
      granted_by: context.userId,
      expires_at: expiresAt.toISOString(),
      can_view_profile: input.canViewProfile,
      can_write_notes: input.canWriteNotes,
      can_write_goals: input.canWriteGoals,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'specialist.grant.created',
    resourceType: 'specialist_grant',
    resourceId: data.id,
    metadata: {
      student_id: input.studentId,
      specialist_id: input.specialistId,
      expires_at: data.expires_at,
    },
  });
  return data;
}

export async function revokeGrant(
  context: AuthContext,
  grantId: string,
  tenantId: string,
): Promise<SpecialistGrantRow> {
  if (!canManageGrants(context, tenantId)) {
    throw new ApiError(403, 'forbidden', 'specialist.grant.denied');
  }
  const { data, error } = await getAdminClient()
    .from('specialist_grants')
    .update({ status: 'revoked' })
    .eq('id', grantId)
    .eq('tenant_id', tenantId)
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId,
    actorUserId: context.userId,
    action: 'specialist.grant.revoked',
    resourceType: 'specialist_grant',
    resourceId: grantId,
  });
  return data;
}

export async function createLearningGoal(
  context: AuthContext,
  input: LearningGoalInput,
): Promise<LearningGoalRow> {
  const grant = await requireGrant(context, input.tenantId, input.studentId, 'goals');
  const { data, error } = await getAdminClient()
    .from('learning_goals')
    .insert({
      tenant_id: input.tenantId,
      student_id: input.studentId,
      grant_id: grant.id,
      title: input.title,
      description: input.description ?? null,
      target_date: input.targetDate ?? null,
      created_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'specialist.goal.created',
    resourceType: 'learning_goal',
    resourceId: data.id,
  });
  return data;
}

export async function recordGoalProgress(
  context: AuthContext,
  input: GoalProgressInput,
): Promise<GoalProgressRow> {
  const admin = getAdminClient();
  const { data: goal, error: goalError } = await admin
    .from('learning_goals')
    .select('id, tenant_id, student_id')
    .eq('id', input.goalId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (goalError) fail(goalError);
  if (!goal) throw new ApiError(404, 'not_found', 'specialist.error.denied');
  await requireGrant(context, input.tenantId, goal.student_id, 'goals');

  const { data, error } = await admin
    .from('goal_progress')
    .insert({
      tenant_id: input.tenantId,
      goal_id: input.goalId,
      recorded_by: context.userId,
      status: input.status,
      percent: input.percent,
      note: input.note ?? null,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  const update = input.status === 'achieved' ? { status: 'achieved' as const } : { status: 'active' as const };
  const { error: updateError } = await admin.from('learning_goals').update(update).eq('id', input.goalId);
  if (updateError) fail(updateError);

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'specialist.goal.progress_recorded',
    resourceType: 'learning_goal',
    resourceId: input.goalId,
    metadata: { status: input.status, percent: input.percent },
  });
  return data;
}

export async function createSpecialistNote(
  context: AuthContext,
  input: SpecialistNoteInput,
): Promise<SpecialistNoteRow> {
  const grant = await requireGrant(context, input.tenantId, input.studentId, 'notes');
  const { data, error } = await getAdminClient()
    .from('specialist_notes')
    .insert({
      tenant_id: input.tenantId,
      student_id: input.studentId,
      grant_id: grant.id,
      observation: input.observation,
      created_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'specialist.note.created',
    resourceType: 'specialist_note',
    resourceId: data.id,
  });
  return data;
}

export async function createIntervention(
  context: AuthContext,
  input: InterventionInput,
): Promise<InterventionRow> {
  const grant = await requireGrant(context, input.tenantId, input.studentId, 'notes');
  const { data, error } = await getAdminClient()
    .from('interventions')
    .insert({
      tenant_id: input.tenantId,
      student_id: input.studentId,
      grant_id: grant.id,
      intervention_type: input.interventionType,
      description: input.description,
      status: input.status,
      start_date: input.startDate ?? null,
      end_date: input.endDate ?? null,
      created_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'specialist.intervention.created',
    resourceType: 'intervention',
    resourceId: data.id,
    metadata: { intervention_type: input.interventionType, status: input.status },
  });
  return data;
}
