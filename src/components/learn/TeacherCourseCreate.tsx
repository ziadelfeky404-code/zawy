'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/components/i18n-provider';
import type { Locale } from '@/i18n';

export function TeacherCourseCreate({ tenantId, locale }: { tenantId: string; locale: Locale }) {
  const { t } = useI18n();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setSuccess(false);
    setError('');

    try {
      const response = await fetch('/api/v1/courses', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          title,
          slug,
          description: description || undefined,
          locale,
          status: 'draft',
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string; details?: Record<string, string> };
        };
        const details = Object.values(payload?.error?.details ?? {});
        setError(details.join(' ') || payload?.error?.message || t('learn.teacher.createError'));
        return;
      }

      setTitle('');
      setSlug('');
      setDescription('');
      setSuccess(true);
      router.refresh();
    } catch {
      setError(t('learn.teacher.createError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{t('learn.teacher.newCourse')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
          <div aria-live="polite" aria-atomic="true" role="status">
            {success && <p className="rounded-lg bg-primary/10 p-3 text-sm">{t('learn.teacher.courseCreated')}</p>}
            {error && <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          </div>
          <div className="space-y-2">
            <label htmlFor="teacher-course-title" className="text-sm font-medium">
              {t('learn.field.title')}
            </label>
            <Input
              id="teacher-course-title"
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('learn.placeholder.title')}
              required
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="teacher-course-slug" className="text-sm font-medium">
              {t('learn.field.slug')}
            </label>
            <Input
              id="teacher-course-slug"
              name="slug"
              dir="ltr" lang="en"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              placeholder={t('learn.placeholder.slug')}
              required
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="teacher-course-description" className="text-sm font-medium">
              {t('learn.field.description')}
            </label>
            <Textarea
              id="teacher-course-description"
              name="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t('learn.placeholder.description')}
              rows={3}
            />
          </div>
          <Button type="submit" disabled={submitting}>
            {submitting ? t('common.loading') : t('learn.teacher.createCourse')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
