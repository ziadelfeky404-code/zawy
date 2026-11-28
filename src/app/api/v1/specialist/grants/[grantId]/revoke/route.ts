import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { idSchema } from '@/lib/learn/validation';
import { revokeGrant } from '@/lib/specialist/specialist-service';
import { grantRevokeSchema } from '@/lib/specialist/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ grantId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { grantId } = await context.params;
    const parsedId = idSchema.safeParse(grantId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const input = await parseJsonBody(request, grantRevokeSchema);
    const auth = await requireUser();
    const grant = await revokeGrant(auth, parsedId.data, input.tenantId);
    return apiSuccess({ grant });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
