import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { reviewSubmission } from '@/lib/learn/assignment-service';
import { idSchema, submissionReviewSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ submissionId: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { submissionId } = await context.params;
    const parsedId = idSchema.safeParse(submissionId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, submissionReviewSchema);
    const submission = await reviewSubmission(auth, parsedId.data, input);
    return apiSuccess({ submission });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
