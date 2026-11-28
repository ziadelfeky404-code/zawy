import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { listPendingResults } from '@/lib/assess/assessment-service';
import { questionBankListQuerySchema } from '@/lib/assess/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, questionBankListQuerySchema);
    const results = await listPendingResults(auth, query.tenantId);
    return apiSuccess({ results });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
