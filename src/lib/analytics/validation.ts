import { z } from 'zod';
import { idSchema } from '@/lib/learn/validation';

export const reportQuerySchema = z.strictObject({
  tenantId: idSchema,
  branchId: idSchema.optional(),
});

export const reportExportSchema = z.strictObject({
  tenantId: idSchema,
  scopeType: z.enum(['student', 'class', 'organization']),
  scopeId: idSchema.optional(),
  branchId: idSchema.optional(),
}).superRefine((value, context) => {
  if (value.scopeType !== 'organization' && !value.scopeId) {
    context.addIssue({
      code: 'custom',
      path: ['scopeId'],
      message: 'analytics.error.scopeRequired',
    });
  }
});

export type ReportExportInput = z.infer<typeof reportExportSchema>;
