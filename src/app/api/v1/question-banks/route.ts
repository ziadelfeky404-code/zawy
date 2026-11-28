import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createQuestionBank, listQuestionBanks } from '@/lib/assess/assessment-service';
import { questionBankCreateSchema, questionBankListQuerySchema } from '@/lib/assess/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, questionBankListQuerySchema);
    const banks = await listQuestionBanks(auth, query.tenantId);
    return apiSuccess({ banks });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, questionBankCreateSchema);
    const bank = await createQuestionBank(auth, input);
    return apiSuccess({ bank }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
