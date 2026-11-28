import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { buildDataExport } from '@/lib/governance/governance-service';
import { dataExportQuerySchema } from '@/lib/governance/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ requestId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { requestId } = await context.params;
    const parsedId = idSchema.safeParse(requestId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const query = parseQuery(request, dataExportQuerySchema);
    const bundle = await buildDataExport(auth, query.tenantId, query.userId);
    return apiSuccess({ requestId: parsedId.data, bundle });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
