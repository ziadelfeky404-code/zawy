import type { NextRequest } from 'next/server';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { listAssignedStudents } from '@/lib/specialist/specialist-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const students = await listAssignedStudents(auth);
    return apiSuccess({ students });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
