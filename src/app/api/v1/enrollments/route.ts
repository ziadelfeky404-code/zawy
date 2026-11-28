import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { enrollStudent, listEnrollments } from '@/lib/learn/enrollment-service';
import {
  enrollmentCreateSchema,
  enrollmentListQuerySchema,
} from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, enrollmentListQuerySchema);
    const enrollments = await listEnrollments(auth, query.tenantId, {
      classId: query.classId,
      studentId: query.studentId,
      courseId: query.courseId,
      status: query.status,
    });
    return apiSuccess({ enrollments });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, enrollmentCreateSchema);
    const enrollment = await enrollStudent(auth, input);
    return apiSuccess({ enrollment }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
