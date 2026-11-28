import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { getAssessmentDetail } from '@/lib/assess/assessment-service';
import { assessmentListQuerySchema } from '@/lib/assess/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ assessmentId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { assessmentId } = await context.params;
    const parsedId = idSchema.safeParse(assessmentId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const query = parseQuery(request, assessmentListQuerySchema);
    const detail = await getAssessmentDetail(auth, query.tenantId, parsedId.data);
    return apiSuccess(detail);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
