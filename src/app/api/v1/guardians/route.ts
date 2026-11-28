import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createGuardian, listOwnGuardians } from '@/lib/governance/governance-service';
import { guardianCreateSchema } from '@/lib/governance/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const guardians = await listOwnGuardians(auth);
    return apiSuccess({ guardians });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, guardianCreateSchema);
    const guardian = await createGuardian(auth, input);
    return apiSuccess({ guardian }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
