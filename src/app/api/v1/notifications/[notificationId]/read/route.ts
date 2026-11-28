import type { NextRequest } from 'next/server';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { markNotificationRead } from '@/lib/connect/notification-service';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ notificationId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { notificationId } = await context.params;
    const parsedId = idSchema.safeParse(notificationId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const notification = await markNotificationRead(auth, parsedId.data);
    return apiSuccess({ notification });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
