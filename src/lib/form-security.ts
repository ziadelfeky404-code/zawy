import { createHash } from 'crypto';

// Best-effort in-process limiter. On serverless platforms each instance has its
// own map, so pair this with platform-level rate limiting/WAF for production.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;
const buckets = new Map<string, { count: number; expiresAt: number }>();

export function clientFingerprint(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || request.headers.get('x-real-ip') || 'unknown';
  return createHash('sha256').update(ip).digest('hex').slice(0, 32);
}

export function rateLimitAllowed(fingerprint: string, form: string): boolean {
  const now = Date.now();
  const key = `${form}:${fingerprint}:${Math.floor(now / WINDOW_MS)}`;
  const bucket = buckets.get(key) || { count: 0, expiresAt: now + WINDOW_MS };

  if (now > bucket.expiresAt) {
    bucket.count = 0;
    bucket.expiresAt = now + WINDOW_MS;
  }

  bucket.count += 1;
  buckets.set(key, bucket);

  if (buckets.size > 5000) {
    for (const [bucketKey, value] of buckets) {
      if (value.expiresAt < now) buckets.delete(bucketKey);
    }
  }

  return bucket.count <= MAX_REQUESTS;
}

export function isHumanSubmission(body: Record<string, unknown>): boolean {
  const honeypot = body.website;
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return false;

  const startedAt = body.started_at;
  if (typeof startedAt === 'number' && Number.isFinite(startedAt)) {
    if (Date.now() - startedAt < 3000) return false;
  }

  return true;
}
