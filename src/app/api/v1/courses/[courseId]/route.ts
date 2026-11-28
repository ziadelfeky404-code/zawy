import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { getCourseTree, updateCourse } from '@/lib/learn/course-service';
import { courseUpdateSchema, idSchema } from '@/lib/learn/validation';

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
    const course = await getCourseTree(auth, parsedId.data);
    return apiSuccess({ course });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { courseId } = await context.params;
    const parsedId = idSchema.safeParse(courseId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, courseUpdateSchema);
    const course = await updateCourse(auth, parsedId.data, input);
    return apiSuccess({ course });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
