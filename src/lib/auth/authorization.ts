/**
 * Pure server-side authorization helpers. These are a convenience layer for
 * route handlers; RLS and database functions remain the security boundary.
 */
export type Membership = {
  tenantId: string;
  role: string;
  branchIds: string[];
  permissions: string[];
};

export type AuthorizationSubject = {
  userId?: string;
  memberships: Membership[];
  cmsAdmin?: boolean;
};

const TENANT_ADMIN_ROLES = new Set(['owner', 'org_admin']);

export function hasTenantPermission(
  subject: AuthorizationSubject,
  tenantId: string,
  permission: string,
): boolean {
  return subject.memberships.some(
    (membership) =>
      membership.tenantId === tenantId && membership.permissions.includes(permission),
  );
}

export function isTenantAdmin(subject: AuthorizationSubject, tenantId: string): boolean {
  return (
    subject.cmsAdmin === true ||
    subject.memberships.some(
      (membership) =>
        membership.tenantId === tenantId && TENANT_ADMIN_ROLES.has(membership.role),
    )
  );
}

export function canAccessBranch(
  subject: AuthorizationSubject,
  tenantId: string,
  branchId: string,
): boolean {
  if (isTenantAdmin(subject, tenantId)) return true;

  return subject.memberships.some(
    (membership) =>
      membership.tenantId === tenantId &&
      (membership.branchIds.length === 0 || membership.branchIds.includes(branchId)),
  );
}

/** A teacher owns their classes; tenant admins additionally respect branch scope. */
export function canAccessClass(
  subject: AuthorizationSubject,
  tenantId: string,
  classRecord: { teacherId: string; branchId: string | null },
): boolean {
  if (subject.userId && subject.userId === classRecord.teacherId) return true;
  if (!isTenantAdmin(subject, tenantId)) return false;
  return !classRecord.branchId || canAccessBranch(subject, tenantId, classRecord.branchId);
}
