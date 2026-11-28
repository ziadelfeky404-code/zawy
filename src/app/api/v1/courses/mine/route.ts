import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { listStudentCourses } from '@/lib/learn/enrollment-service';
import { tenantQuerySchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, tenantQuerySchema);
    const courses = await listStudentCourses(auth, query.tenantId);
    return apiSuccess({ courses });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
