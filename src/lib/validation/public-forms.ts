import { z } from 'zod';

/** Validation messages are translation keys; the API layer localizes them. */
export const inquiryTypes = ['request', 'investment', 'product', 'other'] as const;

export const contactSchema = z.strictObject({
  full_name: z
    .string()
    .trim()
    .min(2, 'form.error.nameLength')
    .max(120, 'form.error.generic'),
  email: z.string().trim().email('form.error.email').max(254, 'form.error.generic'),
  inquiry_type: z.enum(inquiryTypes).default('request'),
  message: z
    .string()
    .trim()
    .min(10, 'form.error.messageLength')
    .max(4000, 'form.error.generic'),
  website: z.string().max(0, 'form.error.generic').default(''),
  started_at: z.number().int().nonnegative().optional(),
});

export const pilotSchema = z.strictObject({
  organization_name: z
    .string()
    .trim()
    .min(2, 'form.error.organizationLength')
    .max(200, 'form.error.generic'),
  contact_person: z
    .string()
    .trim()
    .min(2, 'form.error.contactLength')
    .max(120, 'form.error.generic'),
  email: z.string().trim().email('form.error.email').max(254, 'form.error.generic'),
  phone: z.string().trim().max(50, 'form.error.generic').optional().default(''),
  description: z.string().trim().max(4000, 'form.error.generic').optional().default(''),
  website: z.string().max(0, 'form.error.generic').default(''),
  started_at: z.number().int().nonnegative().optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;
export type PilotInput = z.infer<typeof pilotSchema>;

export function firstIssueDetails(error: z.ZodError): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join('.') || 'body';
    details[path] = String(issue.message);
  }
  return details;
}
