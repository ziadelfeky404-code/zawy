'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FormStatus, TextareaField, TextField } from '@/components/forms/form-controls';
import type { FormPhase } from '@/components/forms/use-public-form';
import { parseApiError } from '@/components/forms/public-form-api';
import { useI18n } from '@/components/i18n-provider';
import { formatNumber, translateWith } from '@/i18n';

export type ReviewItem = {
  resultId: string;
  attemptNumber: number;
  studentId: string;
  assessmentTitle: string;
  provisionalScore: number | null;
  maxScore: number | null;
};

type ReviewState = { finalScore: string; notes: string };
type SubmissionState = { phase: FormPhase; message: string };

function initialState(item: ReviewItem): ReviewState {
  return {
    finalScore: item.provisionalScore === null ? '' : String(item.provisionalScore),
    notes: '',
  };
}

export function AssessmentReviewQueue({
  tenantId,
  items: initialItems,
}: {
  tenantId: string;
  items: ReviewItem[];
}) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState(initialItems);
  const [forms, setForms] = useState<Record<string, ReviewState>>(() =>
    Object.fromEntries(initialItems.map((item) => [item.resultId, initialState(item)])),
  );
  const [submissions, setSubmissions] = useState<Record<string, SubmissionState>>({});

  function updateForm(id: string, update: Partial<ReviewState>) {
    setForms((current) => ({
      ...current,
      [id]: { ...(current[id] ?? { finalScore: '', notes: '' }), ...update },
    }));
  }

  function status(id: string): SubmissionState {
    return submissions[id] ?? { phase: 'idle', message: '' };
  }

  async function review(item: ReviewItem) {
    const form = forms[item.resultId] ?? initialState(item);
    const finalScore = Number(form.finalScore);
    if (!Number.isFinite(finalScore)) {
      setSubmissions((current) => ({
        ...current,
        [item.resultId]: { phase: 'error', message: t('common.required') },
      }));
      return;
    }

    setSubmissions((current) => ({
      ...current,
      [item.resultId]: { phase: 'submitting', message: '' },
    }));
    try {
      const response = await fetch(`/api/v1/results/${item.resultId}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          finalScore,
          reviewStatus: 'reviewed',
          reviewerNotes: form.notes || null,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        throw new Error(parseApiError(payload, t('assess.teacher.reviewFailed')));
      }
      setItems((current) => current.filter((entry) => entry.resultId !== item.resultId));
      setSubmissions((current) => ({
        ...current,
        [item.resultId]: { phase: 'success', message: t('assess.teacher.reviewed') },
      }));
    } catch (error) {
      setSubmissions((current) => ({
        ...current,
        [item.resultId]: {
          phase: 'error',
          message: error instanceof Error ? error.message : t('assess.teacher.reviewFailed'),
        },
      }));
    }
  }

  if (items.length === 0) {
    return <p className="text-muted-foreground">{t('assess.teacher.noResults')}</p>;
  }

  return (
    <ul className="space-y-6">
      {items.map((item) => {
        const form = forms[item.resultId] ?? initialState(item);
        const state = status(item.resultId);
        const provisional = translateWith(locale, 'assess.teacher.provisional', {
          score: formatNumber(locale, item.provisionalScore ?? 0),
          max: formatNumber(locale, item.maxScore ?? 0),
        });
        return (
          <li key={item.resultId}>
            <Card>
              <CardContent className="space-y-4 pt-6">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold">{item.assessmentTitle}</h2>
                  <p className="text-sm text-muted-foreground">
                    {translateWith(locale, 'assess.teacher.attempt', {
                      number: formatNumber(locale, item.attemptNumber),
                    })}
                  </p>
                  <p className="text-sm text-muted-foreground">{provisional}</p>
                  <p className="text-sm text-muted-foreground">{t('assess.teacher.pending')}</p>
                </div>
                <form
                  className="grid gap-4 sm:grid-cols-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void review(item);
                  }}
                >
                  <TextField
                    id={`final-score-${item.resultId}`}
                    label={t('assess.teacher.finalScore')}
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={form.finalScore}
                    onChange={(event) => updateForm(item.resultId, { finalScore: event.target.value })}
                  />
                  <TextareaField
                    id={`reviewer-notes-${item.resultId}`}
                    label={t('assess.teacher.reviewerNotes')}
                    value={form.notes}
                    onChange={(event) => updateForm(item.resultId, { notes: event.target.value })}
                  />
                  <div className="sm:col-span-2">
                    <Button type="submit" disabled={state.phase === 'submitting'}>
                      {t('assess.teacher.review')}
                    </Button>
                  </div>
                  <div className="sm:col-span-2">
                    <FormStatus phase={state.phase} message={state.message} />
                  </div>
                </form>
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
