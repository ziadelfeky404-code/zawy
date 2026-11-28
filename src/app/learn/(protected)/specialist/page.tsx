import { redirect } from 'next/navigation';
import { SpecialistPanel } from '@/components/learn/SpecialistPanel';
import { translate } from '@/i18n';
import { getServerLocale } from '@/i18n/server';
import { hasTenantPermission, isTenantAdmin } from '@/lib/auth/authorization';
import { requireUser } from '@/lib/auth/context';
import { listEnrollments } from '@/lib/learn/enrollment-service';
import { getAdminClient } from '@/lib/supabase/admin';
import { getSpecialistSummary, listAssignedStudents } from '@/lib/specialist/specialist-service';

export const dynamic = 'force-dynamic';

type PageProps = { searchParams: Promise<{ student?: string }> };

export default async function SpecialistPage({ searchParams }: PageProps) {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const { student } = await searchParams;
  const [students, assigned] = await Promise.all([
    listAssignedStudents(context).catch(() => []),
    listEnrollments(context, context.memberships[0]?.tenantId ?? '').catch(() => []),
  ]);
  const tenantId = students[0]?.tenantId ?? context.memberships[0]?.tenantId ?? '';
  const selectedId = students.find((item) => item.studentId === student)?.studentId ?? students[0]?.studentId ?? null;
  const summary = selectedId && students.some((item) => item.studentId === selectedId)
    ? await getSpecialistSummary(context, tenantId, selectedId).catch(() => null)
    : null;

  const canManageGrants =
    context.cmsAdmin ||
    context.memberships.some(
      (membership) =>
        isTenantAdmin(context, membership.tenantId) ||
        hasTenantPermission(context, membership.tenantId, 'governance:write'),
    );

  const admin = getAdminClient();
  const studentIds = [...new Set(assigned.map((row) => row.student_id))];
  const [studentProfiles, rolesResult] = await Promise.all([
    studentIds.length
      ? admin.from('user_profiles').select('user_id, full_name').in('user_id', studentIds)
      : Promise.resolve({ data: [], error: null }),
    admin.from('roles').select('id, code'),
  ]);
  const specialistRoleIds = (rolesResult.data ?? [])
    .filter((role) => role.code === 'specialist')
    .map((role) => role.id);
  const { data: memberRows } = specialistRoleIds.length
    ? await admin
        .from('organization_members')
        .select('user_id, role_id')
        .eq('tenant_id', tenantId)
        .in('role_id', specialistRoleIds)
        .eq('status', 'active')
    : { data: [] };
  const specialistIds = [...new Set((memberRows ?? []).map((row) => row.user_id))];
  const { data: specialistProfiles } = specialistIds.length
    ? await admin.from('user_profiles').select('user_id, full_name').in('user_id', specialistIds)
    : { data: [] };

  const nameById = new Map(
    [...(studentProfiles.data ?? []), ...(specialistProfiles ?? [])].map((row) => [row.user_id, row.full_name]),
  );

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{translate(locale, 'specialist.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'specialist.subtitle')}</p>
      </header>
      <SpecialistPanel
        tenantId={tenantId}
        students={students}
        selectedStudentId={selectedId}
        summary={summary}
        canManageGrants={canManageGrants}
        studentOptions={studentIds.map((id) => ({ id, name: nameById.get(id) ?? id }))}
        specialistOptions={specialistIds.map((id) => ({ id, name: nameById.get(id) ?? id }))}
      />
    </div>
  );
}
