import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/AdminShell';
import { appendAuditEvent, getAuthContext } from '@/lib/auth/context';

export const dynamic = 'force-dynamic';

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let context = null;
  try {
    context = await getAuthContext();
  } catch {
    redirect('/admin/signin?reason=unavailable');
  }

  if (!context) {
    redirect('/admin/signin');
  }

  if (!context.cmsAdmin) {
    await appendAuditEvent({
      actorUserId: context.userId,
      action: 'admin.access.denied',
      resourceType: 'admin',
      outcome: 'denied',
    }).catch(() => undefined);
    redirect('/admin/signin?reason=forbidden');
  }

  return <AdminShell>{children}</AdminShell>;
}
