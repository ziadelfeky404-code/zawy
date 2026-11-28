import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { updateLesson } from '@/lib/learn/course-service';
import { idSchema, lessonUpdateSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ lessonId: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { lessonId } = await context.params;
    const parsedId = idSchema.safeParse(lessonId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, lessonUpdateSchema);
    const lesson = await updateLesson(auth, parsedId.data, input);
    return apiSuccess({ lesson });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
