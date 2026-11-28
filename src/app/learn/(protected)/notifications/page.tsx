import { redirect } from 'next/navigation';
import { NotificationsPanel } from '@/components/learn/NotificationsPanel';
import { getServerLocale } from '@/i18n/server';
import { translate } from '@/i18n';
import { requireUser } from '@/lib/auth/context';
import { listAnnouncements, listNotifications } from '@/lib/connect/notification-service';

export const dynamic = 'force-dynamic';

const TEACHER_ROLES = new Set(['owner', 'org_admin', 'teacher']);

export default async function NotificationsPage() {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const membership = context.memberships[0];
  if (!context.cmsAdmin && !membership) {
    redirect('/learn/signin?reason=forbidden');
  }
  const tenantId = membership?.tenantId ?? '';
  const [notifications, announcements] = tenantId
    ? await Promise.all([
        listNotifications(context, tenantId).catch(() => []),
        listAnnouncements(context, tenantId).catch(() => []),
      ])
    : [[], []];

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{translate(locale, 'connect.notifications.title')}</h1>
        <p className="text-muted-foreground">
          {translate(locale, 'connect.notifications.subtitle')}
        </p>
      </header>
      <NotificationsPanel
        tenantId={tenantId}
        canPublish={
          context.cmsAdmin ||
          context.memberships.some((item) => TEACHER_ROLES.has(item.role))
        }
        notifications={notifications.map((item) => ({
          id: item.id,
          title: item.title,
          body: item.body,
          readAt: item.read_at,
        }))}
        announcements={announcements.map((item) => ({
          id: item.id,
          title: item.title,
          status: item.status,
        }))}
      />
    </div>
  );
}
