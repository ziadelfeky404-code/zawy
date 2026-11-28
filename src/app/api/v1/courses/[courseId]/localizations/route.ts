import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { upsertCourseLocalization } from '@/lib/learn/course-service';
import { courseLocalizationSchema, idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ courseId: string }> };

export async function PUT(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { courseId } = await context.params;
    const parsedId = idSchema.safeParse(courseId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, courseLocalizationSchema);
    if (input.courseId !== parsedId.data) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId', {
        courseId: 'learn.error.invalidId',
      });
    }
    const localization = await upsertCourseLocalization(auth, input);
    return apiSuccess({ localization });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
