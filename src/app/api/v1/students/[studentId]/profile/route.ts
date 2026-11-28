import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import {
  getStudentProfile,
  upsertStudentProfile,
} from '@/lib/governance/governance-service';
import { studentProfileUpdateSchema, studentQuerySchema } from '@/lib/governance/validation';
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
    const profile = await getStudentProfile(auth, query.tenantId, parsedId.data);
    return apiSuccess({ profile });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { studentId } = await context.params;
    const parsedId = idSchema.safeParse(studentId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const input = await parseJsonBody(request, studentProfileUpdateSchema);
    const profile = await upsertStudentProfile(auth, input.tenantId, parsedId.data, {
      gradeLevel: input.gradeLevel,
      locale: input.locale,
      timezone: input.timezone,
      educationalContext: input.educationalContext,
    });
    return apiSuccess({ profile });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
