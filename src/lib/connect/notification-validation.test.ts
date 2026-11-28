import { describe, expect, it } from 'vitest';
import { announcementCreateSchema } from './notification-validation';

const tenantId = '11111111-1111-4111-8111-111111111111';
const audienceId = '22222222-2222-4222-8222-222222222222';

describe('announcement validation', () => {
  it('requires an audience ID for class and course announcements', () => {
    expect(
      announcementCreateSchema.safeParse({
        tenantId,
        title: 'Weekly update',
        body: 'Please review the lesson.',
        audienceType: 'class',
      }).success,
    ).toBe(false);
    expect(
      announcementCreateSchema.safeParse({
        tenantId,
        title: 'Weekly update',
        body: 'Please review the lesson.',
        audienceType: 'class',
        audienceId,
      }).success,
    ).toBe(true);
  });

  it('requires user IDs for explicit audiences', () => {
    expect(
      announcementCreateSchema.safeParse({
        tenantId,
        title: 'Reminder',
        body: 'Bring your book.',
        audienceType: 'users',
        userIds: [],
      }).success,
    ).toBe(false);
    expect(
      announcementCreateSchema.safeParse({
        tenantId,
        title: 'Reminder',
        body: 'Bring your book.',
        audienceType: 'users',
        userIds: [audienceId],
      }).success,
    ).toBe(true);
  });
});
