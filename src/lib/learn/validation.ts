import { z } from 'zod';

/** LEARN validation messages are translation keys, localized at the API edge. */
const contentStatusSchema = z.enum(['draft', 'published', 'archived']);
const localeSchema = z.enum(['ar', 'en']);
export const idSchema = z.string().uuid('learn.error.invalidId');
const titleSchema = z
  .string()
  .trim()
  .min(2, 'learn.error.titleLength')
  .max(200, 'learn.error.titleLength');
const descriptionSchema = z
  .string()
  .trim()
  .max(5000, 'learn.error.descriptionLength');
const positionSchema = z.number().int().positive('learn.error.positionInvalid');

export const accessibilityMetadataSchema = z.record(
  z.string().max(60),
  z.union([z.string().max(2000), z.boolean(), z.number()]),
);

export const allowedMaterialMimeTypes = [
  'text/plain',
  'text/markdown',
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
  'audio/mp4',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export const allowedSubmissionMimeTypes = [
  'text/plain',
  'text/markdown',
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export const MAX_MATERIAL_BYTES = 50 * 1024 * 1024;

export const courseCreateSchema = z.strictObject({
  tenantId: idSchema,
  branchId: idSchema.nullable().optional(),
  title: titleSchema,
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'learn.error.slugInvalid')
    .max(120, 'learn.error.slugInvalid'),
  description: descriptionSchema.optional(),
  locale: localeSchema.default('ar'),
  status: contentStatusSchema.default('draft'),
});

export const courseUpdateSchema = z
  .strictObject({
    title: titleSchema.optional(),
    description: descriptionSchema.nullable().optional(),
    branchId: idSchema.nullable().optional(),
    locale: localeSchema.optional(),
    status: contentStatusSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'error.validation',
  });

export const courseLocalizationSchema = z.strictObject({
  courseId: idSchema,
  locale: localeSchema,
  title: titleSchema,
  description: descriptionSchema.nullable().optional(),
});

export const moduleCreateSchema = z.strictObject({
  tenantId: idSchema,
  courseId: idSchema,
  title: titleSchema,
  description: descriptionSchema.optional(),
  position: positionSchema,
  status: contentStatusSchema.default('draft'),
});

export const lessonCreateSchema = z
  .strictObject({
    tenantId: idSchema,
    moduleId: idSchema,
    title: titleSchema,
    contentRef: z.string().trim().max(1000, 'learn.error.descriptionLength').nullable().optional(),
    mediaRef: z.string().trim().max(1000, 'learn.error.descriptionLength').nullable().optional(),
    position: positionSchema,
    durationMinutes: z.number().int().positive('learn.error.positionInvalid').nullable().optional(),
    accessibilityMetadata: accessibilityMetadataSchema.default({}),
    status: contentStatusSchema.default('draft'),
  })
  .superRefine((value, context) => {
    if (value.status !== 'published' || !value.mediaRef) return;
    const hasCaptions = Boolean(value.accessibilityMetadata.captions);
    const hasTranscript = Boolean(value.accessibilityMetadata.transcript);
    if (!hasCaptions && !hasTranscript) {
      context.addIssue({
        code: 'custom',
        path: ['accessibilityMetadata'],
        message: 'learn.error.captionsRequired',
      });
    }
  });

export const lessonUpdateSchema = z
  .strictObject({
    title: titleSchema.optional(),
    contentRef: z.string().trim().max(1000).nullable().optional(),
    mediaRef: z.string().trim().max(1000).nullable().optional(),
    position: positionSchema.optional(),
    durationMinutes: z.number().int().positive().nullable().optional(),
    accessibilityMetadata: accessibilityMetadataSchema.optional(),
    status: contentStatusSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'error.validation',
  });

export const tenantQuerySchema = z.strictObject({
  tenantId: idSchema,
});

export const courseListQuerySchema = z.strictObject({
  tenantId: idSchema,
  status: contentStatusSchema.optional(),
});

export const classCreateSchema = z.strictObject({
  tenantId: idSchema,
  branchId: idSchema.nullable().optional(),
  teacherId: idSchema.optional(),
  name: z
    .string()
    .trim()
    .min(2, 'learn.error.titleLength')
    .max(120, 'learn.error.titleLength'),
  code: z
    .string()
    .trim()
    .regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/, 'learn.error.invalidCode')
    .max(60, 'learn.error.invalidCode'),
  description: descriptionSchema.optional(),
});

export const enrollmentStatusSchema = z.enum(['active', 'completed', 'cancelled']);

export const enrollmentCreateSchema = z.strictObject({
  tenantId: idSchema,
  courseId: idSchema,
  studentId: idSchema.optional(),
  classId: idSchema.nullable().optional(),
  status: enrollmentStatusSchema.default('active'),
});

export const classListQuerySchema = z.strictObject({
  tenantId: idSchema,
});

export const enrollmentListQuerySchema = z.strictObject({
  tenantId: idSchema,
  classId: idSchema.optional(),
  studentId: idSchema.optional(),
  courseId: idSchema.optional(),
  status: enrollmentStatusSchema.optional(),
});

export const assignmentCreateSchema = z.strictObject({
  tenantId: idSchema,
  courseId: idSchema.nullable().optional(),
  lessonId: idSchema.nullable().optional(),
  classId: idSchema.nullable().optional(),
  title: titleSchema,
  instructions: descriptionSchema.optional(),
  dueAt: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), 'learn.error.invalidId')
    .nullable()
    .optional(),
  status: contentStatusSchema.default('draft'),
});

export const submissionCreateSchema = z
  .strictObject({
    tenantId: idSchema,
    assignmentId: idSchema,
    textAnswer: z.string().trim().max(20000).optional(),
    fileName: z
      .string()
      .trim()
      .min(1, 'learn.error.invalidFileName')
      .max(200, 'learn.error.invalidFileName')
      .regex(/^[^\\/:*?"<>|\u0000-\u001F]+$/, 'learn.error.invalidFileName')
      .optional(),
    mimeType: z.enum(allowedSubmissionMimeTypes, { error: 'learn.error.invalidMime' }).optional(),
    fileSize: z.number().int().positive().max(MAX_MATERIAL_BYTES).optional(),
  })
  .superRefine((value, context) => {
    if (!value.textAnswer && !value.fileName) {
      context.addIssue({
        code: 'custom',
        path: ['textAnswer'],
        message: 'learn.error.submissionRequired',
      });
    }
    if (value.fileName && (!value.mimeType || !value.fileSize)) {
      context.addIssue({
        code: 'custom',
        path: ['fileSize'],
        message: 'learn.error.submissionRequired',
      });
    }
  });

export const submissionReviewSchema = z.strictObject({
  status: z.enum(['reviewed', 'returned']),
  feedback: z.string().trim().max(5000).optional(),
  score: z.number().min(0, 'learn.error.invalidScore').max(100, 'learn.error.invalidScore').optional(),
});

export const assignmentListQuerySchema = z.strictObject({
  tenantId: idSchema,
  classId: idSchema.optional(),
  courseId: idSchema.optional(),
  status: contentStatusSchema.optional(),
});

export const submissionListQuerySchema = z.strictObject({
  tenantId: idSchema,
  assignmentId: idSchema.optional(),
  studentId: idSchema.optional(),
  status: z.enum(['draft', 'submitted', 'reviewed', 'returned']).optional(),
});

export const materialUploadSchema = z.strictObject({
  tenantId: idSchema,
  lessonId: idSchema.nullable().optional(),
  fileName: z
    .string()
    .trim()
    .min(1, 'learn.error.invalidFileName')
    .max(200, 'learn.error.invalidFileName')
    .regex(/^[^\\/:*?"<>|\u0000-\u001F]+$/, 'learn.error.invalidFileName'),
  mimeType: z.enum(allowedMaterialMimeTypes, {
    error: 'learn.error.invalidMime',
  }),
  fileSize: z
    .number()
    .int()
    .positive()
    .max(MAX_MATERIAL_BYTES, 'learn.error.fileTooLarge'),
  altText: z.string().trim().max(500).optional(),
  caption: z.string().trim().max(2000).optional(),
  captionsRef: z.string().trim().max(1000).optional(),
  transcriptRef: z.string().trim().max(1000).optional(),
  accessibilityMetadata: accessibilityMetadataSchema.default({}),
});

export const progressRecordSchema = z.strictObject({
  tenantId: idSchema,
  lessonId: idSchema,
  status: z.enum(['in_progress', 'completed']).default('completed'),
  timeSpentSeconds: z.number().int().nonnegative('learn.error.positionInvalid').optional(),
  lastPositionSeconds: z.number().int().nonnegative('learn.error.positionInvalid').nullable().optional(),
  metadata: accessibilityMetadataSchema.default({}),
});

export const progressCourseQuerySchema = z.strictObject({
  tenantId: idSchema,
  studentId: idSchema.optional(),
});

export const progressStudentQuerySchema = z.strictObject({
  tenantId: idSchema,
});

export type CourseCreateInput = z.infer<typeof courseCreateSchema>;
export type CourseUpdateInput = z.infer<typeof courseUpdateSchema>;
export type CourseLocalizationInput = z.infer<typeof courseLocalizationSchema>;
export type ModuleCreateInput = z.infer<typeof moduleCreateSchema>;
export type LessonCreateInput = z.infer<typeof lessonCreateSchema>;
export type LessonUpdateInput = z.infer<typeof lessonUpdateSchema>;

export const materialListQuerySchema = z.strictObject({
  tenantId: idSchema,
  lessonId: idSchema.optional(),
});

export type ClassCreateInput = z.infer<typeof classCreateSchema>;
export type EnrollmentCreateInput = z.infer<typeof enrollmentCreateSchema>;
export type EnrollmentStatus = z.infer<typeof enrollmentStatusSchema>;
export type AssignmentCreateInput = z.infer<typeof assignmentCreateSchema>;
export type SubmissionCreateInput = z.infer<typeof submissionCreateSchema>;
export type SubmissionReviewInput = z.infer<typeof submissionReviewSchema>;
export type MaterialUploadInput = z.infer<typeof materialUploadSchema>;
export type ProgressRecordInput = z.infer<typeof progressRecordSchema>;
export type ContentStatus = z.infer<typeof contentStatusSchema>;
