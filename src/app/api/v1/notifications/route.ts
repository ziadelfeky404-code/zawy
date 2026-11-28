import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { notificationListQuerySchema } from '@/lib/connect/notification-validation';
import { listNotifications } from '@/lib/connect/notification-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, notificationListQuerySchema);
    const notifications = await listNotifications(auth, query.tenantId);
    return apiSuccess({ notifications });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
