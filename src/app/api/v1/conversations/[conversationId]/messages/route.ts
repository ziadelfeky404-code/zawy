import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { conversationListQuerySchema, messageCreateSchema } from '@/lib/connect/validation';
import { listMessages, sendMessage } from '@/lib/connect/messaging-service';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ conversationId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { conversationId } = await context.params;
    const parsedId = idSchema.safeParse(conversationId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const query = parseQuery(request, conversationListQuerySchema);
    const messages = await listMessages(auth, query.tenantId, parsedId.data);
    return apiSuccess({ messages });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { conversationId } = await context.params;
    const parsedId = idSchema.safeParse(conversationId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, messageCreateSchema);
    const message = await sendMessage(auth, parsedId.data, input);
    return apiSuccess({ message }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
