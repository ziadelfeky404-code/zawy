import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createAssessment, listAssessments } from '@/lib/assess/assessment-service';
import { assessmentCreateSchema, assessmentListQuerySchema } from '@/lib/assess/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, assessmentListQuerySchema);
    const assessments = await listAssessments(auth, query.tenantId, query.status);
    return apiSuccess({ assessments });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, assessmentCreateSchema);
    const assessment = await createAssessment(auth, input);
    return apiSuccess({ assessment }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
