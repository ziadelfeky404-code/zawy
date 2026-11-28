import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { saveAnswer } from '@/lib/assess/assessment-service';
import { answerSaveSchema } from '@/lib/assess/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ attemptId: string; questionId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { attemptId, questionId } = await context.params;
    const attempt = idSchema.safeParse(attemptId);
    const question = idSchema.safeParse(questionId);
    if (!attempt.success || !question.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, answerSaveSchema);
    const answer = await saveAnswer(auth, attempt.data, question.data, input);
    return apiSuccess({ answer });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
