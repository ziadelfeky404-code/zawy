import { describe, expect, it } from 'vitest';
import {
  accommodationCreateSchema,
  answerSaveSchema,
  assessmentCreateSchema,
  attemptSubmitSchema,
  questionBankCreateSchema,
  questionCreateSchema,
  resultReviewSchema,
} from './validation';

const tenantId = '11111111-1111-4111-8111-111111111111';
const bankId = '22222222-2222-4222-8222-222222222222';
const assessmentId = '33333333-3333-4333-8333-333333333333';
const studentId = '44444444-4444-4444-8444-444444444444';
const questionId = '55555555-5555-4555-8555-555555555555';

describe('ASSESS validation', () => {
  it('accepts question banks with safe defaults', () => {
    const result = questionBankCreateSchema.safeParse({ tenantId, title: 'Reading bank' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.status).toBe('draft');
  });

  it('requires a valid answer key for objective questions', () => {
    const base = {
      tenantId,
      bankId,
      questionType: 'multiple_choice' as const,
      prompt: 'Which option is correct?',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
    };
    expect(questionCreateSchema.safeParse({ ...base, correctOptions: ['a'] }).success).toBe(true);
    expect(questionCreateSchema.safeParse(base).success).toBe(false);
    expect(
      questionCreateSchema.safeParse({ ...base, correctOptions: ['missing'] }).success,
    ).toBe(false);
    expect(
      questionCreateSchema.safeParse({
        ...base,
        correctOptions: ['a'],
        options: [
          { id: 'a', label: 'A' },
          { id: 'a', label: 'Duplicate' },
        ],
      }).success,
    ).toBe(false);
  });

  it('accepts short answers only with expected text', () => {
    const base = {
      tenantId,
      bankId,
      questionType: 'short_answer' as const,
      prompt: 'Write the main idea.',
    };
    expect(questionCreateSchema.safeParse(base).success).toBe(false);
    expect(
      questionCreateSchema.safeParse({ ...base, expectedText: 'A main idea' }).success,
    ).toBe(true);
  });

  it('requires published questions when creating an assessment', () => {
    expect(
      assessmentCreateSchema.safeParse({
        tenantId,
        title: 'Weekly quiz',
        questionIds: [],
      }).success,
    ).toBe(false);
    expect(
      assessmentCreateSchema.safeParse({
        tenantId,
        title: 'Weekly quiz',
        questionIds: [questionId],
        maxAttempts: 2,
      }).success,
    ).toBe(true);
  });

  it('requires both assessment and student IDs for accommodations', () => {
    expect(
      accommodationCreateSchema.safeParse({
        tenantId,
        studentId,
        extraTimeSeconds: 300,
      }).success,
    ).toBe(false);
    expect(
      accommodationCreateSchema.safeParse({
        tenantId,
        assessmentId,
        studentId,
        extraTimeSeconds: 300,
      }).success,
    ).toBe(true);
  });

  it('validates strict attempt and review payloads', () => {
    expect(attemptSubmitSchema.safeParse({ tenantId }).success).toBe(true);
    expect(attemptSubmitSchema.safeParse({ tenantId, finalScore: 10 }).success).toBe(false);
    expect(
      answerSaveSchema.safeParse({ tenantId, selectedOptions: ['a'] }).success,
    ).toBe(true);
    expect(
      resultReviewSchema.safeParse({
        tenantId,
        finalScore: -1,
        reviewStatus: 'reviewed',
      }).success,
    ).toBe(false);
    expect(
      resultReviewSchema.safeParse({
        tenantId,
        finalScore: 8,
        reviewStatus: 'reviewed',
      }).success,
    ).toBe(true);
  });
});
