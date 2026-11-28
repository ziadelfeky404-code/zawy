import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { getCourseProgress } from '@/lib/learn/progress-service';
import { idSchema, progressCourseQuerySchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ courseId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { courseId } = await context.params;
    const parsedId = idSchema.safeParse(courseId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const query = parseQuery(request, progressCourseQuerySchema);
    const progress = await getCourseProgress(auth, parsedId.data, query.studentId);
    return apiSuccess({ progress });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
