import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { submitAttempt } from '@/lib/assess/assessment-service';
import { attemptSubmitSchema } from '@/lib/assess/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { attemptId } = await context.params;
    const parsedId = idSchema.safeParse(attemptId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, attemptSubmitSchema);
    const result = await submitAttempt(auth, parsedId.data, input.tenantId);
    return apiSuccess({ result });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
