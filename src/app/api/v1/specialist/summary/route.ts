import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { getSpecialistSummary } from '@/lib/specialist/specialist-service';
import { specialistStudentQuerySchema } from '@/lib/specialist/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const query = parseQuery(request, specialistStudentQuerySchema);
    const auth = await requireUser();
    const summary = await getSpecialistSummary(auth, query.tenantId, query.studentId);
    return apiSuccess({ summary });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
