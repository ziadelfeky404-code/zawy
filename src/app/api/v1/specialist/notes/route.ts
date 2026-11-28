import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createSpecialistNote } from '@/lib/specialist/specialist-service';
import { specialistNoteCreateSchema } from '@/lib/specialist/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const input = await parseJsonBody(request, specialistNoteCreateSchema);
    const auth = await requireUser();
    const note = await createSpecialistNote(auth, input);
    return apiSuccess({ note }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
