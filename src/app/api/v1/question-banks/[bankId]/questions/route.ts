import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createQuestion, listQuestions } from '@/lib/assess/assessment-service';
import {
  questionBankListQuerySchema,
  questionCreateSchema,
} from '@/lib/assess/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ bankId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { bankId } = await context.params;
    const parsedId = idSchema.safeParse(bankId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const query = parseQuery(request, questionBankListQuerySchema);
    const questions = await listQuestions(auth, query.tenantId, parsedId.data);
    return apiSuccess({ questions });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { bankId } = await context.params;
    const parsedId = idSchema.safeParse(bankId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, questionCreateSchema);
    if (input.bankId !== parsedId.data) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId', {
        bankId: 'learn.error.invalidId',
      });
    }
    const question = await createQuestion(auth, input);
    return apiSuccess({ question }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
