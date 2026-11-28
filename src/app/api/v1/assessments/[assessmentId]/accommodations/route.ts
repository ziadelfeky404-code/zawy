import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createAccommodation } from '@/lib/assess/assessment-service';
import { accommodationCreateSchema } from '@/lib/assess/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ assessmentId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { assessmentId } = await context.params;
    const parsedId = idSchema.safeParse(assessmentId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, accommodationCreateSchema);
    if (input.assessmentId !== parsedId.data) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId', {
        assessmentId: 'learn.error.invalidId',
      });
    }
    const accommodation = await createAccommodation(auth, input);
    return apiSuccess({ accommodation }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
