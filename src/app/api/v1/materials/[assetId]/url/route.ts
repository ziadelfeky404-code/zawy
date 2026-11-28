import type { NextRequest } from 'next/server';
import {
  ApiError,
  apiErrorResponse,
  apiSuccess,
  requestLocale,
} from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { getMaterialDownloadUrl } from '@/lib/learn/materials-service';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ assetId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const locale = requestLocale(request);
  try {
    const { assetId } = await context.params;
    const parsedId = idSchema.safeParse(assetId);
    if (!parsedId.success) {
      throw new ApiError(400, 'validation_failed', 'learn.error.invalidId');
    }
    const auth = await requireUser();
    const result = await getMaterialDownloadUrl(auth, parsedId.data);
    return apiSuccess({ url: result.url, expiresIn: result.expiresIn });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
