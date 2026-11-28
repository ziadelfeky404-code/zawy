/** Structured, PII-scrubbed logging shared by edge middleware and Node routes. */

export type LogLevel = 'info' | 'warn' | 'error';

const SENSITIVE_KEYS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'accesstoken',
  'refreshtoken',
  'password',
  'secret',
  'token',
  'apikey',
  'email',
  'phone',
  'fullname',
  'ip',
  'xforwardedfor',
  'xforwardedproto',
]);

const EMAIL_PATTERN = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const PHONE_PATTERN = /\+?\d[\d\s-]{7,}\d/g;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;

function keyIsSensitive(key: string): boolean {
  return SENSITIVE_KEYS.has(key.toLowerCase().replace(/[^a-z0-9]/g, ''));
}

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === 'string') {
    return value
      .replace(EMAIL_PATTERN, '[REDACTED]')
      .replace(PHONE_PATTERN, '[REDACTED]')
      .replace(JWT_PATTERN, '[REDACTED]');
  }
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return value;
  if (depth >= 4) return '[TRUNCATED]';
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => scrubValue(item, depth + 1));
  if (typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      output[key] = keyIsSensitive(key) ? '[REDACTED]' : scrubValue(item, depth + 1);
    }
    return output;
  }
  return '[REDACTED]';
}

/** Redacts identifiers before any value reaches stdout or an external sink. */
export function scrubForLog(value: unknown): unknown {
  return scrubValue(value, 0);
}

export function createRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function requestIdFrom(headers: Headers): string {
  const incoming = headers.get('x-request-id');
  return incoming && /^[A-Za-z0-9_.:-]{1,128}$/.test(incoming) ? incoming : createRequestId();
}

export function logStructured(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
): void {
  const record = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    ...(scrubForLog(fields) as Record<string, unknown>),
  });
  if (level === 'error') console.error(record);
  else if (level === 'warn') console.warn(record);
  else console.info(record);
}

/** Optional external sink; silently disabled when no webhook is configured. */
export async function sendErrorEvent(
  event: string,
  fields: Record<string, unknown>,
): Promise<void> {
  const url = process.env.OBSERVABILITY_WEBHOOK_URL;
  if (!url || !url.startsWith('https://')) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
        event,
        ...(scrubForLog(fields) as Record<string, unknown>),
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Observability must never change the user-facing response.
  }
}
