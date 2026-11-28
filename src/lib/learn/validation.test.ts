import { describe, expect, it } from 'vitest';
import {
  assignmentCreateSchema,
  classCreateSchema,
  courseCreateSchema,
  courseUpdateSchema,
  enrollmentCreateSchema,
  lessonCreateSchema,
  materialUploadSchema,
  submissionCreateSchema,
  submissionReviewSchema,
} from './validation';

const tenantId = '11111111-1111-4111-8111-111111111111';
const moduleId = '22222222-2222-4222-8222-222222222222';

describe('LEARN course validation', () => {
  it('accepts a valid course with safe defaults', () => {
    const result = courseCreateSchema.safeParse({
      tenantId,
      title: 'Reading foundations',
      slug: 'reading-foundations',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.locale).toBe('ar');
      expect(result.data.status).toBe('draft');
    }
  });

  it('rejects unsafe slugs and unknown fields', () => {
    expect(
      courseCreateSchema.safeParse({
        tenantId,
        title: 'Reading foundations',
        slug: 'Reading Foundations!',
      }).success,
    ).toBe(false);
    expect(
      courseCreateSchema.safeParse({
        tenantId,
        title: 'Reading foundations',
        slug: 'reading-foundations',
        extra: true,
      }).success,
    ).toBe(false);
  });

  it('requires at least one field for course updates', () => {
    expect(courseUpdateSchema.safeParse({}).success).toBe(false);
    expect(courseUpdateSchema.safeParse({ title: 'Updated course' }).success).toBe(true);
  });

  it('validates class codes and enrollment defaults', () => {
    expect(
      classCreateSchema.safeParse({
        tenantId,
        name: 'Grade 3 A',
        code: 'GRADE-3-A',
      }).success,
    ).toBe(true);
    expect(
      classCreateSchema.safeParse({
        tenantId,
        name: 'Grade 3 A',
        code: 'grade 3',
      }).success,
    ).toBe(false);

    const enrollment = enrollmentCreateSchema.safeParse({
      tenantId,
      courseId: moduleId,
    });
    expect(enrollment.success).toBe(true);
    if (enrollment.success) expect(enrollment.data.status).toBe('active');
  });

  it('validates material upload metadata', () => {
    const valid = {
      tenantId,
      fileName: 'lesson-notes.pdf',
      mimeType: 'application/pdf',
      fileSize: 1024,
    };
    expect(materialUploadSchema.safeParse(valid).success).toBe(true);
    expect(
      materialUploadSchema.safeParse({ ...valid, mimeType: 'application/x-msdownload' }).success,
    ).toBe(false);
    expect(
      materialUploadSchema.safeParse({ ...valid, fileSize: 60 * 1024 * 1024 }).success,
    ).toBe(false);
    expect(
      materialUploadSchema.safeParse({ ...valid, fileName: '../secret.pdf' }).success,
    ).toBe(false);
  });

  it('validates assignments and submission payloads', () => {
    const assignment = assignmentCreateSchema.safeParse({
      tenantId,
      courseId: moduleId,
      title: 'Chapter summary',
      dueAt: '2030-01-01T00:00:00Z',
    });
    expect(assignment.success).toBe(true);

    expect(
      submissionCreateSchema.safeParse({ tenantId, assignmentId: moduleId }).success,
    ).toBe(false);
    expect(
      submissionCreateSchema.safeParse({
        tenantId,
        assignmentId: moduleId,
        textAnswer: 'My answer',
      }).success,
    ).toBe(true);
    expect(
      submissionCreateSchema.safeParse({
        tenantId,
        assignmentId: moduleId,
        fileName: 'answer.pdf',
      }).success,
    ).toBe(false);
    expect(
      submissionReviewSchema.safeParse({ status: 'reviewed', score: 101 }).success,
    ).toBe(false);
    expect(
      submissionReviewSchema.safeParse({ status: 'returned', feedback: 'Please revise' }).success,
    ).toBe(true);
  });

  it('requires captions or transcript before publishing a video lesson', () => {
    const base = {
      tenantId,
      moduleId,
      title: 'Video lesson',
      mediaRef: 'https://cdn.example.test/lesson.mp4',
      position: 1,
      status: 'published',
    };

    expect(lessonCreateSchema.safeParse(base).success).toBe(false);
    expect(
      lessonCreateSchema.safeParse({
        ...base,
        accessibilityMetadata: { transcript: 'https://cdn.example.test/lesson.txt' },
      }).success,
    ).toBe(true);
  });
});
