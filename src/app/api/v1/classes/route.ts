import type { NextRequest } from 'next/server';
import { parseJsonBody, parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createClass, listClasses } from '@/lib/learn/enrollment-service';
import { classCreateSchema, classListQuerySchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const query = parseQuery(request, classListQuerySchema);
    const classes = await listClasses(auth, query.tenantId);
    return apiSuccess({ classes });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, classCreateSchema);
    const createdClass = await createClass(auth, input);
    return apiSuccess({ class: createdClass }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
