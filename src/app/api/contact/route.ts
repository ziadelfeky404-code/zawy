import type { NextRequest } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import {
  clientFingerprint,
  consumeFormRateLimit,
  isHumanSubmission,
  MAX_FORM_BYTES,
} from '@/lib/form-security';
import { ApiError, apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { contactSchema, firstIssueDetails } from '@/lib/validation/public-forms';
import { translate } from '@/i18n';

const RETENTION_MS = 365 * 24 * 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);

  try {
    const declaredLength = Number(request.headers.get('content-length') ?? 0);
    if (declaredLength > MAX_FORM_BYTES) {
      throw new ApiError(413, 'payload_too_large', 'form.error.generic');
    }

    const body: unknown = await request.json().catch(() => {
      throw new ApiError(400, 'invalid_json', 'form.error.generic');
    });
    if (!isHumanSubmission(body)) {
      throw new ApiError(400, 'invalid_body', 'form.error.generic');
    }

    const fingerprint = clientFingerprint(request);
    if (!fingerprint) {
      throw new ApiError(400, 'missing_client_ip', 'form.error.generic');
    }

    if (!(await consumeFormRateLimit(fingerprint, 'contact'))) {
      throw new ApiError(429, 'rate_limited', 'form.error.rateLimit');
    }

    const validation = contactSchema.safeParse(body);
    if (!validation.success) {
      throw new ApiError(
        400,
        'validation_failed',
        'form.error.validation',
        firstIssueDetails(validation.error),
      );
    }

    const { website: _website, started_at: _startedAt, ...input } = validation.data;
    const admin = getAdminClient();
    const { error } = await admin.from('contact_messages').insert({
      ...input,
      ip_hash: fingerprint,
      retention_until: new Date(Date.now() + RETENTION_MS).toISOString(),
    });
    if (error) throw new ApiError(500, 'write_failed', 'form.error.generic');

    await admin.from('audit_logs').insert({
      action: 'contact_message.created',
      resource_type: 'contact_messages',
      outcome: 'success',
      metadata: { inquiry_type: input.inquiry_type },
    });

    return apiSuccess({ message: translate(locale, 'form.success') }, 201);
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
