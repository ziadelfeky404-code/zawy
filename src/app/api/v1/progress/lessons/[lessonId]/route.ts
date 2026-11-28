import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { saveProgress } from '@/lib/learn/progress-service';
import { idSchema, progressRecordSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ lessonId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { lessonId } = await context.params;
    const parsedId = idSchema.safeParse(lessonId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, progressRecordSchema);
    if (input.lessonId !== parsedId.data) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId', {
        lessonId: 'learn.error.invalidId',
      });
    }
    const progress = await saveProgress(auth, input);
    return apiSuccess({ progress });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
