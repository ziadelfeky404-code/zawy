import 'server-only';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import type { Locale } from '@/i18n';
import type { Json, Tables } from '@/types/database';
import { hasTenantPermission, type Membership } from './authorization';

export type { Membership } from './authorization';

export type AuthContext = {
  userId: string;
  email: string | null;
  locale: Locale;
  profile: Tables<'user_profiles'> | null;
  cmsAdmin: boolean;
  memberships: Membership[];
};

/** Resolves the authoritative server-side identity for the current request. */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const supabase = await createClient();
  if (!supabase) {
    throw new ApiError(503, 'auth_unavailable', 'error.generic');
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const [profileResult, adminResult, memberResult, roleResult, permissionLinkResult, permissionResult] =
    await Promise.all([
      supabase.from('user_profiles').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('admin_profiles').select('role').eq('id', user.id).maybeSingle(),
      supabase
        .from('organization_members')
        .select('tenant_id, role_id, branch_ids')
        .eq('user_id', user.id)
        .eq('status', 'active'),
      supabase.from('roles').select('id, code'),
      supabase.from('role_permissions').select('role_id, permission_id'),
      supabase.from('permissions').select('id, code'),
    ]);

  const roles = new Map((roleResult.data ?? []).map((role) => [role.id, role.code]));
  const permissions = new Map(
    (permissionResult.data ?? []).map((permission) => [permission.id, permission.code]),
  );
  const permissionsByRole = new Map<string, string[]>();
  for (const link of permissionLinkResult.data ?? []) {
    const codes = permissionsByRole.get(link.role_id) ?? [];
    const code = permissions.get(link.permission_id);
    if (code) codes.push(code);
    permissionsByRole.set(link.role_id, codes);
  }

  const memberships: Membership[] = (memberResult.data ?? []).map((member) => ({
    tenantId: member.tenant_id,
    role: roles.get(member.role_id) ?? 'unknown',
    branchIds: member.branch_ids ?? [],
    permissions: permissionsByRole.get(member.role_id) ?? [],
  }));

  return {
    userId: user.id,
    email: user.email ?? null,
    locale: (profileResult.data?.locale ?? 'ar') as Locale,
    profile: profileResult.data ?? null,
    cmsAdmin: adminResult.data?.role === 'admin' || adminResult.data?.role === 'super_admin',
    memberships,
  };
});

export async function requireUser(): Promise<AuthContext> {
  const context = await getAuthContext();
  if (!context) throw new ApiError(401, 'unauthorized', 'auth.unauthorized');
  return context;
}

export async function requireCmsAdmin(): Promise<AuthContext> {
  const context = await requireUser();
  if (!context.cmsAdmin) throw new ApiError(403, 'forbidden', 'auth.forbidden');
  return context;
}

export function requireTenantPermission(
  context: AuthContext,
  tenantId: string,
  permission: string,
): void {
  if (!hasTenantPermission(context, tenantId, permission)) {
    throw new ApiError(403, 'forbidden', 'auth.forbidden');
  }
}

export async function appendAuditEvent(event: {
  tenantId?: string | null;
  actorUserId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  outcome?: 'success' | 'denied' | 'error';
  requestId?: string;
  metadata?: { [key: string]: Json };
}): Promise<void> {
  const { error } = await getAdminClient().from('audit_logs').insert({
    tenant_id: event.tenantId ?? null,
    actor_user_id: event.actorUserId,
    action: event.action,
    resource_type: event.resourceType,
    resource_id: event.resourceId ?? null,
    outcome: event.outcome ?? 'success',
    request_id: event.requestId ?? null,
    metadata: event.metadata ?? {},
  });
  if (error) {
    // Auditing must never be silently skipped in production logs.
    console.error('audit_log.write_failed', { action: event.action, message: error.message });
  }
}
