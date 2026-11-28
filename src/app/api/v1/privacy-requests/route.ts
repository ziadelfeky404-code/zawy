import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import {
  createPrivacyRequest,
  listPrivacyRequests,
} from '@/lib/governance/governance-service';
import {
  notificationListQuerySchema,
} from '@/lib/connect/notification-validation';
import { privacyRequestCreateSchema } from '@/lib/governance/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, notificationListQuerySchema);
    const requests = await listPrivacyRequests(auth, query.tenantId);
    return apiSuccess({ requests });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, privacyRequestCreateSchema);
    const record = await createPrivacyRequest(auth, input);
    return apiSuccess({ record }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
