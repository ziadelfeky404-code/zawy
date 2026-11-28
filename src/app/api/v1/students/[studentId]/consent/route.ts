import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { listConsentRecords } from '@/lib/governance/governance-service';
import { studentQuerySchema } from '@/lib/governance/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ studentId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { studentId } = await context.params;
    const parsedId = idSchema.safeParse(studentId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const query = parseQuery(request, studentQuerySchema);
    const records = await listConsentRecords(auth, query.tenantId, parsedId.data);
    return apiSuccess({ records });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
