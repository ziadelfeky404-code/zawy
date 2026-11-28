import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { startAttempt } from '@/lib/assess/assessment-service';
import { attemptCreateSchema } from '@/lib/assess/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, attemptCreateSchema);
    const attempt = await startAttempt(auth, input);
    return apiSuccess({ attempt }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
