import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { ApiError, apiErrorResponse, requestLocale } from './errors';

function request(headers: Record<string, string>): NextRequest {
  return new NextRequest('https://zawy.test/api/contact', { headers });
}

describe('API error handling', () => {
  it('prefers the locale cookie over Accept-Language', () => {
    expect(
      requestLocale(request({ cookie: 'NEXT_LOCALE=en', 'accept-language': 'ar' })),
    ).toBe('en');
    expect(requestLocale(request({ 'accept-language': 'en-US,en;q=0.9' }))).toBe('en');
    expect(requestLocale(request({ 'accept-language': 'ar' }))).toBe('ar');
  });

  it('returns a localized, structured error envelope', async () => {
    const response = apiErrorResponse(
      new ApiError(429, 'rate_limited', 'form.error.rateLimit'),
      'en',
    );

    expect(response.status).toBe(429);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'rate_limited',
        message: 'Too many attempts. Please try again later.',
      },
    });
  });

  it('localizes validation detail keys in the error envelope', async () => {
    const response = apiErrorResponse(
      new ApiError(400, 'validation_failed', 'error.validation', {
        slug: 'learn.error.slugInvalid',
      }),
      'ar',
    );
    const payload = (await response.json()) as {
      error: { details?: Record<string, string> };
    };

    expect(payload.error.details?.slug).toBe(
      'استخدم حروفاً لاتينية صغيرة وأرقاماً وشرطات فقط',
    );
  });

  it('does not leak internal error details', async () => {
    const response = apiErrorResponse(new Error('database password=secret'), 'ar');
    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(response.status).toBe(500);
    expect(payload.error.code).toBe('internal_error');
    expect(payload.error.message).not.toContain('secret');
  });
});
