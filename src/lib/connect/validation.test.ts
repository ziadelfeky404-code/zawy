import { describe, expect, it } from 'vitest';
import { conversationCreateSchema, messageCreateSchema } from './validation';

const tenantId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';

describe('CONNECT validation', () => {
  it('requires at least one participant and rejects unknown fields', () => {
    const base = {
      tenantId,
      topic: 'Reading support',
      participants: [{ userId, participantRole: 'parent' as const }],
    };
    expect(conversationCreateSchema.safeParse(base).success).toBe(true);
    expect(conversationCreateSchema.safeParse({ ...base, participants: [] }).success).toBe(false);
    expect(conversationCreateSchema.safeParse({ ...base, extra: true }).success).toBe(false);
  });

  it('validates message bodies', () => {
    expect(messageCreateSchema.safeParse({ tenantId, body: 'Hello' }).success).toBe(true);
    expect(messageCreateSchema.safeParse({ tenantId, body: '   ' }).success).toBe(false);
    expect(messageCreateSchema.safeParse({ tenantId, body: 'x'.repeat(8001) }).success).toBe(false);
  });
});
