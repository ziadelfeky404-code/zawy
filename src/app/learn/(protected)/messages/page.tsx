import { redirect } from 'next/navigation';
import { MessagesPanel } from '@/components/learn/MessagesPanel';
import { getServerLocale } from '@/i18n/server';
import { translate } from '@/i18n';
import { requireUser } from '@/lib/auth/context';
import { listConversations } from '@/lib/connect/messaging-service';

export const dynamic = 'force-dynamic';

export default async function MessagesPage() {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const membership = context.memberships[0];
  if (!context.cmsAdmin && !membership) {
    redirect('/learn/signin?reason=forbidden');
  }

  const conversations = membership
    ? await listConversations(context, membership.tenantId).catch(() => [])
    : [];

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{translate(locale, 'connect.messages.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'connect.messages.subtitle')}</p>
      </header>
      <MessagesPanel
        tenantId={membership?.tenantId ?? ''}
        conversations={conversations.map((item) => ({ id: item.id, topic: item.topic }))}
      />
    </div>
  );
}
