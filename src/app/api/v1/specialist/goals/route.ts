import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createLearningGoal } from '@/lib/specialist/specialist-service';
import { learningGoalCreateSchema } from '@/lib/specialist/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const input = await parseJsonBody(request, learningGoalCreateSchema);
    const auth = await requireUser();
    const goal = await createLearningGoal(auth, input);
    return apiSuccess({ goal }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
