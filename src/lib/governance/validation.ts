import { z } from 'zod';
import { idSchema } from '@/lib/learn/validation';

const relationshipSchema = z.enum(['parent', 'legal_guardian', 'caregiver']);
const consentStatusSchema = z.enum(['pending', 'granted', 'withdrawn']);

export const studentProfileUpdateSchema = z.strictObject({
  tenantId: idSchema,
  gradeLevel: z.string().trim().max(50).nullable().optional(),
  locale: z.enum(['ar', 'en']).optional(),
  timezone: z.string().trim().max(64).optional(),
  educationalContext: z.string().trim().max(2000).nullable().optional(),
});

export const guardianCreateSchema = z.strictObject({
  tenantId: idSchema,
  userId: idSchema,
  relationship: relationshipSchema,
});

export const guardianLinkSchema = z.strictObject({
  tenantId: idSchema,
  studentId: idSchema,
  guardianId: idSchema,
  canViewProgress: z.boolean().default(true),
  canViewConsent: z.boolean().default(true),
  canMessage: z.boolean().default(true),
});

export const consentCreateSchema = z.strictObject({
  tenantId: idSchema,
  studentId: idSchema,
  guardianId: idSchema.nullable().optional(),
  purpose: z.string().trim().min(2, 'governance.error.purposeRequired').max(200),
  purposeVersion: z.string().trim().min(1, 'governance.error.purposeRequired').max(40),
  status: consentStatusSchema.default('granted'),
});

export const consentWithdrawSchema = z.strictObject({
  tenantId: idSchema,
});

export const privacyRequestCreateSchema = z.strictObject({
  tenantId: idSchema.optional(),
  requestType: z.enum(['export', 'deletion']),
});

export const privacyRequestReviewSchema = z.strictObject({
  tenantId: idSchema,
  status: z.enum(['completed', 'rejected']),
});

export const studentQuerySchema = z.strictObject({
  tenantId: idSchema,
});

export const dataExportQuerySchema = z.strictObject({
  tenantId: idSchema,
  userId: idSchema,
});

export const privacyRequestByIdSchema = z.strictObject({
  tenantId: idSchema,
});

export type GuardianInput = z.infer<typeof guardianCreateSchema>;
export type GuardianLinkInput = z.infer<typeof guardianLinkSchema>;
export type ConsentInput = z.infer<typeof consentCreateSchema>;
export type PrivacyRequestInput = z.infer<typeof privacyRequestCreateSchema>;
