import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createGrant } from '@/lib/specialist/specialist-service';
import { grantCreateSchema } from '@/lib/specialist/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const input = await parseJsonBody(request, grantCreateSchema);
    const auth = await requireUser();
    const grant = await createGrant(auth, input);
    return apiSuccess({ grant }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
