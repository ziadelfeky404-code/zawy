import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { listContentAssets } from '@/lib/learn/materials-service';
import { materialListQuerySchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, materialListQuerySchema);
    const assets = await listContentAssets(auth, query.tenantId, query.lessonId);
    return apiSuccess({ assets });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
