import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { linkGuardian, listGuardianLinks } from '@/lib/governance/governance-service';
import { guardianLinkSchema, studentQuerySchema } from '@/lib/governance/validation';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ studentId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { studentId } = await context.params;
    const parsedId = idSchema.safeParse(studentId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const query = parseQuery(request, studentQuerySchema);
    const links = await listGuardianLinks(auth, query.tenantId, parsedId.data);
    return apiSuccess({ links });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { studentId } = await context.params;
    const parsedId = idSchema.safeParse(studentId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, guardianLinkSchema);
    const link = await linkGuardian(auth, parsedId.data, input);
    return apiSuccess({ link }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
