import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createCourse, listCourses } from '@/lib/learn/course-service';
import { courseCreateSchema, courseListQuerySchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const context = await requireUser();
    const query = parseQuery(request, courseListQuerySchema);
    const courses = await listCourses(context, query.tenantId, query.status);
    return apiSuccess({ courses });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const context = await requireUser();
    const input = await parseJsonBody(request, courseCreateSchema);
    const course = await createCourse(context, input);
    return apiSuccess({ course }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
