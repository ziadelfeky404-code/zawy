import { z } from 'zod';
import { accessibilityMetadataSchema, idSchema } from '@/lib/learn/validation';

const contentStatusSchema = z.enum(['draft', 'published', 'archived']);
const questionTypeSchema = z.enum([
  'multiple_choice',
  'multi_select',
  'true_false',
  'short_answer',
]);
const titleSchema = z.string().trim().min(2, 'learn.error.titleLength').max(200, 'learn.error.titleLength');
const optionSchema = z.strictObject({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(500),
});

export const questionBankCreateSchema = z.strictObject({
  tenantId: idSchema,
  courseId: idSchema.nullable().optional(),
  classId: idSchema.nullable().optional(),
  title: titleSchema,
  description: z.string().trim().max(5000).optional(),
  status: contentStatusSchema.default('draft'),
});

export const questionCreateSchema = z.strictObject({
  tenantId: idSchema,
  bankId: idSchema,
  questionType: questionTypeSchema,
  prompt: z.string().trim().min(2, 'learn.error.titleLength').max(5000),
  options: z.array(optionSchema).max(20).default([]),
  correctOptions: z.array(z.string().trim().min(1)).max(20).default([]),
  expectedText: z.string().trim().max(2000).nullable().optional(),
  explanation: z.string().trim().max(5000).nullable().optional(),
  position: z.number().int().nonnegative('learn.error.positionInvalid').default(0),
  points: z.number().positive('learn.error.positionInvalid').max(100).default(1),
  accessibilityMetadata: accessibilityMetadataSchema.default({}),
  status: contentStatusSchema.default('draft'),
}).superRefine((value, context) => {
  if (value.questionType !== 'short_answer' && value.options.length < 2) {
    context.addIssue({
      code: 'custom',
      path: ['options'],
      message: 'assess.error.optionsRequired',
    });
  }
  if (value.questionType !== 'short_answer' && value.correctOptions.length === 0) {
    context.addIssue({
      code: 'custom',
      path: ['correctOptions'],
      message: 'assess.error.answerKeyRequired',
    });
  }
  if (value.questionType === 'short_answer' && !value.expectedText) {
    context.addIssue({
      code: 'custom',
      path: ['expectedText'],
      message: 'assess.error.answerKeyRequired',
    });
  }
  const optionIds = new Set(value.options.map((option) => option.id));
  if (optionIds.size !== value.options.length) {
    context.addIssue({
      code: 'custom',
      path: ['options'],
      message: 'assess.error.duplicateOption',
    });
  }
  if (value.correctOptions.some((option) => !optionIds.has(option))) {
    context.addIssue({
      code: 'custom',
      path: ['correctOptions'],
      message: 'assess.error.answerOptionInvalid',
    });
  }
});

export const assessmentCreateSchema = z.strictObject({
  tenantId: idSchema,
  bankId: idSchema.nullable().optional(),
  courseId: idSchema.nullable().optional(),
  classId: idSchema.nullable().optional(),
  title: titleSchema,
  instructions: z.string().trim().max(5000).optional(),
  status: contentStatusSchema.default('draft'),
  timeLimitSeconds: z.number().int().positive().nullable().optional(),
  maxAttempts: z.number().int().min(1).max(10).default(1),
  dueAt: z.iso.datetime().nullable().optional(),
  questionIds: z.array(idSchema).min(1, 'assess.error.questionsRequired').max(100),
});

export const accommodationCreateSchema = z.strictObject({
  tenantId: idSchema,
  assessmentId: idSchema,
  studentId: idSchema,
  extraTimeSeconds: z.number().int().nonnegative().default(0),
  allowedAttempts: z.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const questionBankListQuerySchema = z.strictObject({
  tenantId: idSchema,
});

export const attemptCreateSchema = z.strictObject({
  tenantId: idSchema,
  assessmentId: idSchema,
});

export const attemptSubmitSchema = z.strictObject({
  tenantId: idSchema,
});

export const answerSaveSchema = z.strictObject({
  tenantId: idSchema,
  selectedOptions: z.array(z.string().trim().min(1)).max(20).default([]),
  textAnswer: z.string().trim().max(5000).nullable().optional(),
});

export const resultReviewSchema = z.strictObject({
  tenantId: idSchema,
  finalScore: z.number().nonnegative('learn.error.positionInvalid').max(10000),
  reviewStatus: z.enum(['reviewed', 'returned']),
  reviewerNotes: z.string().trim().max(5000).nullable().optional(),
});

export const assessmentListQuerySchema = z.strictObject({
  tenantId: idSchema,
  status: contentStatusSchema.optional(),
});

export type QuestionBankInput = z.infer<typeof questionBankCreateSchema>;
export type QuestionInput = z.infer<typeof questionCreateSchema>;
export type AssessmentInput = z.infer<typeof assessmentCreateSchema>;
export type AccommodationInput = z.infer<typeof accommodationCreateSchema>;
export type AttemptInput = z.infer<typeof attemptCreateSchema>;
export type AnswerInput = z.infer<typeof answerSaveSchema>;
export type ResultReviewInput = z.infer<typeof resultReviewSchema>;
