import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createConsent } from '@/lib/governance/governance-service';
import { consentCreateSchema } from '@/lib/governance/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, consentCreateSchema);
    const record = await createConsent(auth, input);
    return apiSuccess({ record }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
