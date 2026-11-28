import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createAssignment, listAssignments } from '@/lib/learn/assignment-service';
import { assignmentCreateSchema, assignmentListQuerySchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, assignmentListQuerySchema);
    const assignments = await listAssignments(auth, query.tenantId, {
      classId: query.classId,
      courseId: query.courseId,
      status: query.status,
    });
    return apiSuccess({ assignments });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, assignmentCreateSchema);
    const assignment = await createAssignment(auth, input);
    return apiSuccess({ assignment }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
