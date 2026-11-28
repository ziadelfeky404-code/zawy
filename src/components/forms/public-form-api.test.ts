import { describe, expect, it } from 'vitest';
import {
  parseApiError,
  parseApiFieldErrors,
  parseApiSuccessMessage,
} from './public-form-api';

describe('public form API envelope', () => {
  it('reads localized error messages from the structured envelope', () => {
    expect(
      parseApiError(
        { error: { code: 'rate_limited', message: 'Too many attempts' } },
        'fallback',
      ),
    ).toBe('Too many attempts');
  });

  it('never treats a legacy string error as a message object', () => {
    expect(parseApiError({ error: 'database password=secret' }, 'fallback')).toBe('fallback');
    expect(parseApiError(null, 'fallback')).toBe('fallback');
  });

  it('extracts only string field details', () => {
    expect(
      parseApiFieldErrors({
        error: { details: { email: 'invalid', nested: { bad: true }, count: 3 } },
      }),
    ).toEqual({ email: 'invalid' });
    expect(parseApiFieldErrors({ error: { details: [] } })).toEqual({});
  });

  it('reads success messages with a safe fallback', () => {
    expect(parseApiSuccessMessage({ message: 'Sent' }, 'fallback')).toBe('Sent');
    expect(parseApiSuccessMessage({ message: 42 }, 'fallback')).toBe('fallback');
  });
});
