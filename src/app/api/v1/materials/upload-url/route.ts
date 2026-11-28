import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { createMaterialUpload } from '@/lib/learn/materials-service';
import { materialUploadSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const input = await parseJsonBody(request, materialUploadSchema);
    const upload = await createMaterialUpload(auth, input);
    return apiSuccess({ upload }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
