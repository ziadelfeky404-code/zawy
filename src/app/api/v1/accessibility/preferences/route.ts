import type { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { getPreferences, savePreferences } from '@/lib/accessibility/preferences-service';
import { accessibilityPreferencesSchema } from '@/lib/accessibility/preferences';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    return apiSuccess({ preferences: await getPreferences() });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const input = await parseJsonBody(request, accessibilityPreferencesSchema);
    return apiSuccess({ preferences: await savePreferences(input) });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
