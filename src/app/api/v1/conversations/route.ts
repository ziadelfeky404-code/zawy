import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { conversationCreateSchema, conversationListQuerySchema } from '@/lib/connect/validation';
import { createConversation, listConversations } from '@/lib/connect/messaging-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, conversationListQuerySchema);
    const conversations = await listConversations(auth, query.tenantId);
    return apiSuccess({ conversations });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, conversationCreateSchema);
    const conversation = await createConversation(auth, input);
    return apiSuccess({ conversation }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
