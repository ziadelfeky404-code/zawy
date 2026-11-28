import { describe, expect, it } from 'vitest';
import { contactSchema, pilotSchema } from './public-forms';

describe('contactSchema', () => {
  const valid = {
    full_name: 'أحمد Mohamed',
    email: 'ahmed@example.com',
    message: 'أود معرفة المزيد عن البرنامج التجريبي.',
  };

  it('accepts a valid payload and applies safe defaults', () => {
    const result = contactSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.inquiry_type).toBe('request');
      expect(result.data.website).toBe('');
    }
  });

  it('rejects unknown fields', () => {
    const result = contactSchema.safeParse({ ...valid, role: 'admin' });
    expect(result.success).toBe(false);
  });

  it('rejects short fields, invalid email and oversized messages', () => {
    expect(contactSchema.safeParse({ ...valid, full_name: 'أ' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, email: 'not-an-email' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, message: 'قصيرة' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, message: 'x'.repeat(4001) }).success).toBe(false);
  });

  it('rejects a filled honeypot', () => {
    expect(contactSchema.safeParse({ ...valid, website: 'https://spam.example' }).success).toBe(
      false,
    );
  });
});

describe('pilotSchema', () => {
  const valid = {
    organization_name: 'مدرسة النور',
    contact_person: 'منى أحمد',
    email: 'mona@school.example',
  };

  it('accepts a valid payload', () => {
    expect(pilotSchema.safeParse(valid).success).toBe(true);
  });

  it('requires organization and contact person', () => {
    expect(pilotSchema.safeParse({ ...valid, organization_name: '' }).success).toBe(false);
    expect(pilotSchema.safeParse({ ...valid, contact_person: '' }).success).toBe(false);
  });

  it('rejects unknown fields and honeypot content', () => {
    expect(pilotSchema.safeParse({ ...valid, status: 'approved' }).success).toBe(false);
    expect(pilotSchema.safeParse({ ...valid, website: 'bot' }).success).toBe(false);
  });
});
