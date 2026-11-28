import { z } from 'zod';
import { idSchema } from '@/lib/learn/validation';

const audienceTypeSchema = z.enum(['tenant', 'class', 'course', 'users']);

export const announcementCreateSchema = z.strictObject({
  tenantId: idSchema,
  title: z.string().trim().min(2, 'learn.error.titleLength').max(200),
  body: z.string().trim().min(1, 'connect.error.messageRequired').max(8000),
  audienceType: audienceTypeSchema,
  audienceId: idSchema.nullable().optional(),
  userIds: z.array(idSchema).max(500).optional(),
  status: z.enum(['draft', 'published']).default('published'),
}).superRefine((value, context) => {
  if (value.audienceType !== 'tenant' && value.audienceType !== 'users' && !value.audienceId) {
    context.addIssue({
      code: 'custom',
      path: ['audienceId'],
      message: 'connect.error.audienceRequired',
    });
  }
  if (value.audienceType === 'users' && (!value.userIds || value.userIds.length === 0)) {
    context.addIssue({
      code: 'custom',
      path: ['userIds'],
      message: 'connect.error.participantsRequired',
    });
  }
});

export const notificationListQuerySchema = z.strictObject({
  tenantId: idSchema.optional(),
});

export type AnnouncementInput = z.infer<typeof announcementCreateSchema>;
