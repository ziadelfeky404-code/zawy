import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createLesson } from '@/lib/learn/course-service';
import { idSchema, lessonCreateSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ moduleId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { moduleId } = await context.params;
    const parsedId = idSchema.safeParse(moduleId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, lessonCreateSchema);
    if (input.moduleId !== parsedId.data) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId', {
        moduleId: 'learn.error.invalidId',
      });
    }
    const lesson = await createLesson(auth, input);
    return apiSuccess({ lesson }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
