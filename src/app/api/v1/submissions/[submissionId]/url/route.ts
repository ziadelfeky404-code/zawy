import type { NextRequest } from 'next/server';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { getSubmissionDownloadUrl } from '@/lib/learn/assignment-service';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ submissionId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { submissionId } = await context.params;
    const parsedId = idSchema.safeParse(submissionId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const result = await getSubmissionDownloadUrl(auth, parsedId.data);
    return apiSuccess(result);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
