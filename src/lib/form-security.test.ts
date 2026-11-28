import { describe, expect, it } from 'vitest';
import {
  clientFingerprint,
  isHumanSubmission,
  MAX_FORM_BYTES,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_SECONDS,
} from './form-security';

function request(headers: Record<string, string>): Request {
  return new Request('https://zawy.test/api/contact', { headers });
}

describe('clientFingerprint', () => {
  it('prefers the platform-verified Vercel header and hashes deterministically', () => {
    const a = clientFingerprint(request({ 'x-vercel-forwarded-for': '203.0.113.10' }));
    const b = clientFingerprint(request({ 'x-vercel-forwarded-for': '203.0.113.10' }));
    expect(a).toBe(b);
    expect(a).toMatch(/^[a-f0-9]{32}$/);
  });

  it('uses the first forwarded hop and falls back to x-real-ip', () => {
    const forwarded = clientFingerprint(
      request({ 'x-forwarded-for': '203.0.113.11, 10.0.0.1' }),
    );
    const real = clientFingerprint(request({ 'x-real-ip': '203.0.113.11' }));
    expect(forwarded).toBe(real);
  });

  it('returns null when no platform IP is available', () => {
    expect(clientFingerprint(request({}))).toBeNull();
  });
});

describe('form submission guards', () => {
  it('accepts only plain objects', () => {
    expect(isHumanSubmission({ full_name: 'test' })).toBe(true);
    expect(isHumanSubmission([])).toBe(false);
    expect(isHumanSubmission(null)).toBe(false);
    expect(isHumanSubmission('body')).toBe(false);
  });

  it('keeps the documented abuse limits', () => {
    expect(MAX_FORM_BYTES).toBe(16 * 1024);
    expect(RATE_LIMIT_WINDOW_SECONDS).toBe(600);
    expect(RATE_LIMIT_MAX).toBe(5);
  });
});
