import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { idSchema } from '@/lib/learn/validation';
import { recordGoalProgress } from '@/lib/specialist/specialist-service';
import { goalProgressCreateSchema } from '@/lib/specialist/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ goalId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { goalId } = await context.params;
    const parsedId = idSchema.safeParse(goalId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const input = await parseJsonBody(request, goalProgressCreateSchema);
    if (input.goalId !== parsedId.data) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const progress = await recordGoalProgress(auth, input);
    return apiSuccess({ progress }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
