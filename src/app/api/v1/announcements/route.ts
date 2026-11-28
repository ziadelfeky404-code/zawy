import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { conversationListQuerySchema } from '@/lib/connect/validation';
import {
  announcementCreateSchema,
} from '@/lib/connect/notification-validation';
import { createAnnouncement, listAnnouncements } from '@/lib/connect/notification-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, conversationListQuerySchema);
    const announcements = await listAnnouncements(auth, query.tenantId);
    return apiSuccess({ announcements });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, announcementCreateSchema);
    const announcement = await createAnnouncement(auth, input);
    return apiSuccess({ announcement }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
