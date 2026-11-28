import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { withdrawConsent } from '@/lib/governance/governance-service';
import { consentWithdrawSchema } from '@/lib/governance/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ consentId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { consentId } = await context.params;
    const parsedId = idSchema.safeParse(consentId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, consentWithdrawSchema);
    const record = await withdrawConsent(auth, parsedId.data, input.tenantId);
    return apiSuccess({ record });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
