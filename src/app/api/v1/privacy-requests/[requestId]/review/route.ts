import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { reviewPrivacyRequest } from '@/lib/governance/governance-service';
import { privacyRequestReviewSchema } from '@/lib/governance/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ requestId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { requestId } = await context.params;
    const parsedId = idSchema.safeParse(requestId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, privacyRequestReviewSchema);
    const record = await reviewPrivacyRequest(auth, parsedId.data, input.tenantId, input.status);
    return apiSuccess({ record });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
