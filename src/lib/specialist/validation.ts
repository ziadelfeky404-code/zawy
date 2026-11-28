import { z } from 'zod';
import { idSchema } from '@/lib/learn/validation';

/**
 * FR-SPEC-004: the module never emits medical diagnoses. This guard rejects
 * clinical conclusion language before any text is persisted. The Arabic terms
 * are written as escapes so source files remain ASCII-only (i18n check).
 */
const DIAGNOSTIC_PATTERNS = [
  /\b(diagnos\w*|adhd|autis\w*|dyslexi\w*|depress\w*|anxiety disorder|psychos\w*|medicat\w*|prescri\w*)\b/i,
  /\u062A\u0634\u062E\u064A\u0635|\u0645\u0631\u064A\u0636|\u0627\u0636\u0637\u0631\u0627\u0628|\u062A\u0648\u062D\u062F|\u0627\u0643\u062A\u0626\u0627\u0628|\u0639\u0633\u0631 \u0627\u0644\u0642\u0631\u0627\u0621\u0629|\u0641\u0631\u0637 \u0627\u0644\u0646\u0634\u0627\u0637/u,
];

export function containsDiagnosticLanguage(value: string): boolean {
  return DIAGNOSTIC_PATTERNS.some((pattern) => pattern.test(value));
}

const educationalText = z
  .string()
  .trim()
  .min(3, 'specialist.error.textTooShort')
  .max(4000, 'specialist.error.textTooLong')
  .refine((value) => !containsDiagnosticLanguage(value), 'specialist.error.diagnosisForbidden');

export const grantCreateSchema = z.strictObject({
  tenantId: idSchema,
  studentId: idSchema,
  specialistId: idSchema,
  expiresAt: z.iso.datetime(),
  canViewProfile: z.boolean().default(true),
  canWriteNotes: z.boolean().default(true),
  canWriteGoals: z.boolean().default(true),
});

export const grantRevokeSchema = z.strictObject({
  tenantId: idSchema,
});

export const specialistStudentQuerySchema = z.strictObject({
  tenantId: idSchema,
  studentId: idSchema,
});

export const learningGoalCreateSchema = z.strictObject({
  tenantId: idSchema,
  studentId: idSchema,
  title: z.string().trim().min(3, 'specialist.error.textTooShort').max(200),
  description: educationalText.nullable().optional(),
  targetDate: z.iso.date().nullable().optional(),
});

export const goalProgressCreateSchema = z.strictObject({
  tenantId: idSchema,
  goalId: idSchema,
  status: z.enum(['on_track', 'at_risk', 'achieved']),
  percent: z.number().int().min(0).max(100),
  note: educationalText.nullable().optional(),
});

export const specialistNoteCreateSchema = z.strictObject({
  tenantId: idSchema,
  studentId: idSchema,
  observation: educationalText,
});

export const interventionCreateSchema = z.strictObject({
  tenantId: idSchema,
  studentId: idSchema,
  interventionType: z.enum(['instructional', 'accessibility', 'behavioral_support', 'family_support']),
  description: educationalText,
  status: z.enum(['planned', 'active', 'completed', 'stopped']).default('planned'),
  startDate: z.iso.date().nullable().optional(),
  endDate: z.iso.date().nullable().optional(),
});

export type GrantInput = z.infer<typeof grantCreateSchema>;
export type LearningGoalInput = z.infer<typeof learningGoalCreateSchema>;
export type GoalProgressInput = z.infer<typeof goalProgressCreateSchema>;
export type SpecialistNoteInput = z.infer<typeof specialistNoteCreateSchema>;
export type InterventionInput = z.infer<typeof interventionCreateSchema>;
