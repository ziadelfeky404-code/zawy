import { describe, expect, it } from 'vitest';
import {
  consentCreateSchema,
  guardianLinkSchema,
  privacyRequestReviewSchema,
  studentProfileUpdateSchema,
} from './validation';

const tenantId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';

describe('governance validation', () => {
  it('rejects unknown fields on student profiles', () => {
    expect(studentProfileUpdateSchema.safeParse({ tenantId, gradeLevel: '4' }).success).toBe(true);
    expect(
      studentProfileUpdateSchema.safeParse({ tenantId, diagnosis: 'unknown' }).success,
    ).toBe(false);
  });

  it('requires a consent purpose and version', () => {
    expect(
      consentCreateSchema.safeParse({ tenantId, studentId: userId, purpose: '' }).success,
    ).toBe(false);
    expect(
      consentCreateSchema.safeParse({
        tenantId,
        studentId: userId,
        purpose: 'Progress sharing',
        purposeVersion: '1',
      }).success,
    ).toBe(true);
  });

  it('defaults guardian link capabilities to enabled', () => {
    const parsed = guardianLinkSchema.safeParse({
      tenantId,
      studentId: userId,
      guardianId: tenantId,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.canViewProgress).toBe(true);
      expect(parsed.data.canViewConsent).toBe(true);
      expect(parsed.data.canMessage).toBe(true);
    }
  });

  it('only allows terminal privacy request statuses on review', () => {
    expect(
      privacyRequestReviewSchema.safeParse({ tenantId, status: 'completed' }).success,
    ).toBe(true);
    expect(
      privacyRequestReviewSchema.safeParse({ tenantId, status: 'pending' }).success,
    ).toBe(false);
  });
});
