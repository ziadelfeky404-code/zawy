import { describe, expect, it } from 'vitest';
import {
  canAccessBranch,
  canAccessClass,
  hasTenantPermission,
  isTenantAdmin,
  type AuthorizationSubject,
} from './authorization';

const tenant = '11111111-1111-4111-8111-111111111111';
const otherTenant = '22222222-2222-4222-8222-222222222222';
const branchA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const branchB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const teacher: AuthorizationSubject = {
  cmsAdmin: false,
  memberships: [
    {
      tenantId: tenant,
      role: 'teacher',
      branchIds: [branchA],
      permissions: ['course:read', 'course:write'],
    },
  ],
};

describe('tenant authorization helpers', () => {
  it('scopes permissions to the exact tenant', () => {
    expect(hasTenantPermission(teacher, tenant, 'course:write')).toBe(true);
    expect(hasTenantPermission(teacher, otherTenant, 'course:write')).toBe(false);
    expect(hasTenantPermission(teacher, tenant, 'billing:write')).toBe(false);
  });

  it('recognizes tenant owners, admins and platform CMS admins', () => {
    expect(isTenantAdmin(teacher, tenant)).toBe(false);
    expect(isTenantAdmin({ ...teacher, cmsAdmin: true }, tenant)).toBe(true);
    expect(
      isTenantAdmin(
        {
          memberships: [
            { tenantId: tenant, role: 'org_admin', branchIds: [], permissions: [] },
          ],
        },
        tenant,
      ),
    ).toBe(true);
  });

  it('applies branch scope only to non-admin members', () => {
    expect(canAccessBranch(teacher, tenant, branchA)).toBe(true);
    expect(canAccessBranch(teacher, tenant, branchB)).toBe(false);
    expect(canAccessBranch({ ...teacher, cmsAdmin: true }, tenant, branchB)).toBe(true);

    const allBranches: AuthorizationSubject = {
      memberships: [
        {
          tenantId: tenant,
          role: 'specialist',
          branchIds: [],
          permissions: [],
        },
      ],
    };
    expect(canAccessBranch(allBranches, tenant, branchB)).toBe(true);
  });

  it('limits teachers to their own classes and admins to branch scope', () => {
    const classA = { teacherId: 'teacher-a', branchId: branchA };
    const classB = { teacherId: 'teacher-b', branchId: branchB };

    expect(canAccessClass({ ...teacher, userId: 'teacher-a' }, tenant, classA)).toBe(true);
    expect(canAccessClass({ ...teacher, userId: 'teacher-a' }, tenant, classB)).toBe(false);

    const admin: AuthorizationSubject = {
      cmsAdmin: true,
      memberships: [],
    };
    expect(canAccessClass(admin, tenant, classB)).toBe(true);
  });
});
