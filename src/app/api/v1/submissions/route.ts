import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createSubmission, listSubmissions } from '@/lib/learn/assignment-service';
import { submissionCreateSchema, submissionListQuerySchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, submissionListQuerySchema);
    const submissions = await listSubmissions(auth, query.tenantId, {
      assignmentId: query.assignmentId,
      studentId: query.studentId,
      status: query.status,
    });
    return apiSuccess({ submissions });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, submissionCreateSchema);
    const result = await createSubmission(auth, input);
    return apiSuccess(result, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
