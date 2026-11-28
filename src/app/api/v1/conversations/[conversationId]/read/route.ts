import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { conversationReadSchema } from '@/lib/connect/validation';
import { markConversationRead } from '@/lib/connect/messaging-service';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ conversationId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { conversationId } = await context.params;
    const parsedId = idSchema.safeParse(conversationId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, conversationReadSchema);
    await markConversationRead(auth, input.tenantId, parsedId.data);
    return apiSuccess({ marked: true });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
