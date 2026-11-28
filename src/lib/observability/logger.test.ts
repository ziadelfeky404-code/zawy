import { describe, expect, it } from 'vitest';
import { createRequestId, scrubForLog } from './logger';

describe('observability logger', () => {
  it('redacts PII keys and value patterns recursively', () => {
    const result = scrubForLog({
      event: 'api.error',
      email: 'student@example.com',
      authorization: 'Bearer secret',
      nested: { phone: '+20 100 123 4567', query: 'contact student@example.com' },
      status: 500,
    }) as Record<string, unknown>;

    expect(result.email).toBe('[REDACTED]');
    expect(result.authorization).toBe('[REDACTED]');
    expect(result.status).toBe(500);
    expect(JSON.stringify(result)).not.toContain('student@example.com');
    expect(JSON.stringify((result.nested as Record<string, unknown>).phone)).not.toContain('100');
  });

  it('creates unique request ids', () => {
    expect(createRequestId()).not.toBe(createRequestId());
  });
});
