import { redirect } from 'next/navigation';
import { LearnShell } from '@/components/learn/LearnShell';
import { hasTenantPermission } from '@/lib/auth/authorization';
import { getAuthContext } from '@/lib/auth/context';

export const dynamic = 'force-dynamic';

const TEACHER_ROLES = new Set(['owner', 'org_admin', 'teacher']);

export default async function LearnProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let context = null;
  try {
    context = await getAuthContext();
  } catch {
    redirect('/learn/signin?reason=unavailable');
  }
  if (!context) redirect('/learn/signin');

  const canTeacher =
    context.cmsAdmin || context.memberships.some((membership) => TEACHER_ROLES.has(membership.role));
  const canStudent =
    context.cmsAdmin ||
    context.memberships.some((membership) => membership.role === 'student');
  const canParent =
    context.cmsAdmin ||
    context.memberships.some((membership) =>
      ['parent', 'legal_guardian', 'caregiver'].includes(membership.role),
    );

  const canAnalytics =
    context.cmsAdmin ||
    context.memberships.some((membership) =>
      hasTenantPermission(context, membership.tenantId, 'analytics:read'),
    );
  const canSpecialist =
    context.cmsAdmin ||
    context.memberships.some(
      (membership) =>
        membership.role === 'specialist' ||
        hasTenantPermission(context, membership.tenantId, 'specialist:write'),
    );

  return (
    <LearnShell
      canTeacher={canTeacher}
      canStudent={canStudent}
      canParent={canParent}
      canAnalytics={canAnalytics}
      canSpecialist={canSpecialist}
    >
      {children}
    </LearnShell>
  );
}
