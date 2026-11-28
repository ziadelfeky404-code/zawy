import { createHash } from 'node:crypto';
import { getAdminClient } from '@/lib/supabase/admin';

export const MAX_FORM_BYTES = 16 * 1024;
export const RATE_LIMIT_WINDOW_SECONDS = 10 * 60;
export const RATE_LIMIT_MAX = 5;

/**
 * Platform-provided IP only. Vercel sets x-forwarded-for; a missing value is
 * rejected by the caller instead of falling into a shared 'unknown' bucket.
 */
export function clientFingerprint(request: Request): string | null {
  const forwarded = request.headers.get('x-vercel-forwarded-for')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded ?? request.headers.get('x-real-ip')?.trim();
  if (!ip) return null;

  const salt = process.env.RATE_LIMIT_SALT ?? 'zawy';
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

export function isHumanSubmission(body: unknown): body is Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body);
}

/** Persisted, distributed limiter. Returns false when the action is blocked. */
export async function consumeFormRateLimit(
  fingerprint: string,
  form: 'contact' | 'pilot',
): Promise<boolean> {
  const key = `${form}:${fingerprint}`;
  const { data, error } = await getAdminClient().rpc('consume_rate_limit', {
    p_key: key,
    p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
    p_max: RATE_LIMIT_MAX,
  });

  if (error) throw error;
  return data === true;
}
