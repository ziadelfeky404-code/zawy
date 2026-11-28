'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';

export function LessonProgressButton({
  lessonId,
  tenantId,
  completed,
}: {
  lessonId: string;
  tenantId: string;
  completed: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  const handleComplete = async () => {
    setSubmitting(true);
    setMessage('');
    try {
      const response = await fetch(`/api/v1/progress/lessons/${lessonId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tenantId, lessonId, status: 'completed' }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        };
        setMessage(payload?.error?.message ?? t('learn.error.progressDenied'));
        return;
      }
      setMessage(t('learn.progress.saved'));
      router.refresh();
    } catch {
      setMessage(t('learn.error.progressDenied'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" onClick={handleComplete} disabled={submitting || completed}>
        {completed ? t('learn.progress.completed') : t('learn.progress.markComplete')}
      </Button>
      <span role="status" aria-live="polite" className="text-sm text-muted-foreground">
        {message}
      </span>
    </div>
  );
}
