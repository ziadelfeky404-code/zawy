import { describe, expect, it } from 'vitest';
import {
  containsDiagnosticLanguage,
  interventionCreateSchema,
  specialistNoteCreateSchema,
} from './validation';

const tenantId = '11111111-1111-4111-8111-111111111111';
const studentId = '22222222-2222-4222-8222-222222222222';

describe('specialist validation', () => {
  it('rejects English and Arabic diagnostic conclusions', () => {
    expect(containsDiagnosticLanguage('The learner has a medical diagnosis')).toBe(true);
    expect(containsDiagnosticLanguage('تشخيص الطفل باضطراب')).toBe(true);
    expect(containsDiagnosticLanguage('Completed the reading task fluently')).toBe(false);
  });

  it('blocks diagnostic language in notes at the API boundary', () => {
    const result = specialistNoteCreateSchema.safeParse({
      tenantId,
      studentId,
      observation: 'Notes mention a diagnosis of dyslexia',
    });
    expect(result.success).toBe(false);
  });

  it('allows educational observations', () => {
    const result = specialistNoteCreateSchema.safeParse({
      tenantId,
      studentId,
      observation: 'Completed the reading task with text-size support',
    });
    expect(result.success).toBe(true);
  });

  it('rejects unknown fields on interventions', () => {
    expect(
      interventionCreateSchema.safeParse({
        tenantId,
        studentId,
        interventionType: 'instructional',
        description: 'Small-group reading practice',
        medicalNote: 'unexpected',
      }).success,
    ).toBe(false);
  });
});
