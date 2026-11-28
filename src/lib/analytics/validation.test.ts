import { describe, expect, it } from 'vitest';
import { reportExportSchema } from './validation';

const tenantId = '11111111-1111-4111-8111-111111111111';
const scopeId = '22222222-2222-4222-8222-222222222222';

describe('analytics validation', () => {
  it('requires a scope id for student and class reports', () => {
    expect(reportExportSchema.safeParse({ tenantId, scopeType: 'student' }).success).toBe(false);
    expect(reportExportSchema.safeParse({ tenantId, scopeType: 'class' }).success).toBe(false);
    expect(
      reportExportSchema.safeParse({ tenantId, scopeType: 'organization' }).success,
    ).toBe(true);
  });

  it('accepts scoped reports with an id', () => {
    const parsed = reportExportSchema.safeParse({ tenantId, scopeType: 'student', scopeId });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.scopeId).toBe(scopeId);
  });

  it('rejects unknown fields and invalid scopes', () => {
    expect(
      reportExportSchema.safeParse({ tenantId, scopeType: 'all', scopeId }).success,
    ).toBe(false);
    expect(
      reportExportSchema.safeParse({ tenantId, scopeType: 'student', scopeId, extra: true }).success,
    ).toBe(false);
  });
});
