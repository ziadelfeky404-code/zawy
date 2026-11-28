import { z } from 'zod';
import { idSchema } from '@/lib/learn/validation';

const conversationTypeSchema = z.enum(['parent_teacher', 'specialist', 'class']);
const participantRoleSchema = z.enum(['parent', 'student', 'teacher', 'specialist', 'admin']);

export const conversationCreateSchema = z.strictObject({
  tenantId: idSchema,
  topic: z.string().trim().min(2, 'learn.error.titleLength').max(200),
  conversationType: conversationTypeSchema.default('parent_teacher'),
  studentId: idSchema.nullable().optional(),
  classId: idSchema.nullable().optional(),
  participants: z
    .array(
      z.strictObject({
        userId: idSchema,
        participantRole: participantRoleSchema,
        canWrite: z.boolean().default(true),
      }),
    )
    .min(1, 'connect.error.participantsRequired')
    .max(20),
});

export const conversationListQuerySchema = z.strictObject({
  tenantId: idSchema,
});

export const messageCreateSchema = z.strictObject({
  tenantId: idSchema,
  body: z.string().trim().min(1, 'connect.error.messageRequired').max(8000),
});

export const conversationReadSchema = z.strictObject({
  tenantId: idSchema,
});

export type ConversationInput = z.infer<typeof conversationCreateSchema>;
export type MessageInput = z.infer<typeof messageCreateSchema>;
