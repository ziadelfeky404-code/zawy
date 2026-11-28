import { describe, expect, it } from 'vitest';
import { canSetFinalScore } from './review-policy';

const tenantId = '11111111-1111-4111-8111-111111111111';
const reviewerId = '22222222-2222-4222-8222-222222222222';
const studentId = '33333333-3333-4333-8333-333333333333';

const reviewer = {
  userId: reviewerId,
  memberships: [
    {
      tenantId,
      role: 'teacher',
      branchIds: [],
      permissions: ['assessment:review'],
    },
  ],
};

describe('human review policy', () => {
  it('allows a different scoped reviewer to set the final score', () => {
    expect(canSetFinalScore(reviewer, tenantId, studentId)).toBe(true);
  });

  it('never allows the attempt owner to set their own final score', () => {
    expect(canSetFinalScore(reviewer, tenantId, reviewerId)).toBe(false);
  });

  it('never allows a user without review permission', () => {
    expect(
      canSetFinalScore(
        {
          userId: studentId,
          memberships: [
            {
              tenantId,
              role: 'student',
              branchIds: [],
              permissions: ['attempt:write', 'assessment:read'],
            },
          ],
        },
        tenantId,
        reviewerId,
      ),
    ).toBe(false);
  });

  it('never crosses tenant boundaries', () => {
    expect(canSetFinalScore(reviewer, '44444444-4444-4444-8444-444444444444', studentId)).toBe(
      false,
    );
  });
});
