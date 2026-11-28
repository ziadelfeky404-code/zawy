import { redirect } from 'next/navigation';
import { AnalyticsPanel } from '@/components/learn/AnalyticsPanel';
import { Card, CardContent } from '@/components/ui/card';
import { translate } from '@/i18n';
import { getServerLocale } from '@/i18n/server';
import { hasTenantPermission, isTenantAdmin } from '@/lib/auth/authorization';
import { requireUser } from '@/lib/auth/context';
import { listClasses, listEnrollments } from '@/lib/learn/enrollment-service';
import { getAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage() {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const membership = context.memberships[0];

  if (!context.cmsAdmin && !membership) {
    return (
      <Card>
        <CardContent className="pt-6">{translate(locale, 'analytics.denied')}</CardContent>
      </Card>
    );
  }
  if (
    !context.cmsAdmin &&
    membership &&
    !isTenantAdmin(context, membership.tenantId) &&
    !hasTenantPermission(context, membership.tenantId, 'analytics:read')
  ) {
    return (
      <Card>
        <CardContent className="pt-6">{translate(locale, 'analytics.denied')}</CardContent>
      </Card>
    );
  }

  const tenantId = membership?.tenantId ?? '';
  const canExport =
    context.cmsAdmin ||
    (!!membership &&
      (isTenantAdmin(context, tenantId) ||
        hasTenantPermission(context, tenantId, 'analytics:export')));

  const [classes, enrollments] = await Promise.all([
    membership ? listClasses(context, tenantId).catch(() => []) : Promise.resolve([]),
    membership ? listEnrollments(context, tenantId).catch(() => []) : Promise.resolve([]),
  ]);
  const studentIds = [...new Set(enrollments.map((row) => row.student_id))];
  const { data: profiles } = studentIds.length
    ? await getAdminClient()
        .from('user_profiles')
        .select('user_id, full_name')
        .in('user_id', studentIds)
    : { data: [] };

  const nameById = new Map((profiles ?? []).map((row) => [row.user_id, row.full_name]));

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{translate(locale, 'analytics.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'analytics.subtitle')}</p>
      </header>
      <AnalyticsPanel
        tenantId={tenantId}
        classes={classes.map((row) => ({ id: row.id, name: row.name }))}
        students={studentIds.map((id) => ({ id, name: nameById.get(id) ?? id }))}
        canExport={canExport}
      />
    </div>
  );
}
