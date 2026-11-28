import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { reviewResult } from '@/lib/assess/assessment-service';
import { resultReviewSchema } from '@/lib/assess/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ resultId: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { resultId } = await context.params;
    const parsedId = idSchema.safeParse(resultId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, resultReviewSchema);
    const result = await reviewResult(auth, parsedId.data, input);
    return apiSuccess({ result });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
