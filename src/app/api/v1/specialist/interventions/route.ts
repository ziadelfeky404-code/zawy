import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createIntervention } from '@/lib/specialist/specialist-service';
import { interventionCreateSchema } from '@/lib/specialist/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const input = await parseJsonBody(request, interventionCreateSchema);
    const auth = await requireUser();
    const intervention = await createIntervention(auth, input);
    return apiSuccess({ intervention }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
