'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';

import { Textarea } from '@/components/ui/textarea';
import { FormStatus } from '@/components/forms/form-controls';
import type { FormPhase } from '@/components/forms/use-public-form';
import { parseApiError } from '@/components/forms/public-form-api';
import { useI18n } from '@/components/i18n-provider';
import { translateWith } from '@/i18n';
import type { Json } from '@/types/database';

type QuestionType =
  | 'multiple_choice'
  | 'multi_select'
  | 'true_false'
  | 'short_answer';

export type AssessmentQuestion = {
  id: string;
  question_type: QuestionType;
  prompt: string;
  options: Json;
  points: number;
  position: number;
  accessibility_metadata: Json;
};

type AnswerState = { selectedOptions: string[]; textAnswer: string };

type Props = {
  tenantId: string;
  assessmentId: string;
  title: string;
  instructions: string | null;
  questions: AssessmentQuestion[];
  timeLimitSeconds: number | null;
};

type Option = { id: string; label: string };

function asOptions(value: Json): Option[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const option = item as Record<string, unknown>;
    if (typeof option.id !== 'string' || typeof option.label !== 'string') return [];
    return [{ id: option.id, label: option.label }];
  });
}

export function AssessmentTaker({
  tenantId,
  assessmentId,
  title,
  instructions,
  questions,
  timeLimitSeconds,
}: Props) {
  const { t, locale } = useI18n();
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, AnswerState>>({});
  const [phase, setPhase] = useState<FormPhase>('idle');
  const [message, setMessage] = useState('');

  const timeLabel = timeLimitSeconds
    ? translateWith(locale, 'assess.student.timeLimit', {
        minutes: Math.max(1, Math.ceil(timeLimitSeconds / 60)),
      })
    : t('assess.student.noTimeLimit');

  async function postJson(path: string, body: unknown): Promise<Record<string, unknown>> {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      throw new Error(parseApiError(payload, t('error.generic')));
    }
    return payload;
  }

  async function start() {
    setPhase('submitting');
    setMessage('');
    try {
      const payload = await postJson('/api/v1/attempts', { tenantId, assessmentId });
      const attempt = payload.attempt as { id?: string } | undefined;
      if (!attempt?.id) throw new Error(t('error.generic'));
      setAttemptId(attempt.id);
      setPhase('success');
      setMessage(title);
    } catch (error) {
      setPhase('error');
      setMessage(error instanceof Error ? error.message : t('error.generic'));
    }
  }

  function updateAnswer(questionId: string, update: Partial<AnswerState>) {
    setAnswers((current) => {
      const existing = current[questionId] ?? { selectedOptions: [], textAnswer: '' };
      return { ...current, [questionId]: { ...existing, ...update } };
    });
  }

  function toggleOption(question: AssessmentQuestion, optionId: string) {
    const current = answers[question.id]?.selectedOptions ?? [];
    if (question.question_type === 'multi_select') {
      updateAnswer(question.id, {
        selectedOptions: current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId],
      });
      return;
    }
    updateAnswer(question.id, { selectedOptions: [optionId] });
  }

  async function submit() {
    if (!attemptId) return;
    setPhase('submitting');
    setMessage('');
    try {
      for (const question of questions) {
        const answer = answers[question.id] ?? { selectedOptions: [], textAnswer: '' };
        await postJson(`/api/v1/attempts/${attemptId}/answers/${question.id}`, {
          tenantId,
          selectedOptions: answer.selectedOptions,
          textAnswer: question.question_type === 'short_answer' ? answer.textAnswer : null,
        });
      }
      await postJson(`/api/v1/attempts/${attemptId}/submit`, { tenantId });
      setAttemptId(null);
      setPhase('success');
      setMessage(t('assess.student.submitted'));
    } catch (error) {
      setPhase('error');
      setMessage(error instanceof Error ? error.message : t('assess.student.submitFailed'));
    }
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{title}</h1>
        {instructions && (
          <p className="text-muted-foreground" dir="auto">
            {instructions}
          </p>
        )}
        <p className="text-sm text-muted-foreground">{timeLabel}</p>
        <FormStatus phase={phase} message={message} />
      </header>

      {!attemptId ? (
        <Button type="button" onClick={start} disabled={phase === 'submitting'}>
          {t('assess.student.start')}
        </Button>
      ) : (
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {questions.map((question, index) => {
            const options = asOptions(question.options);
            const answer = answers[question.id] ?? { selectedOptions: [], textAnswer: '' };
            const isText = question.question_type === 'short_answer';
            const questionLabel = translateWith(locale, 'assess.student.questionPosition', {
              current: index + 1,
              total: questions.length,
            });
            return (
              <fieldset key={question.id} className="rounded-xl border p-4">
                <legend className="px-1 text-sm font-semibold">{questionLabel}</legend>
                <p className="mb-4 text-base font-medium" dir="auto">
                  {question.prompt}
                </p>
                {isText ? (
                  <Textarea
                    dir="auto"
                    value={answer.textAnswer}
                    aria-label={t('assess.student.answer')}
                    onChange={(event) => updateAnswer(question.id, { textAnswer: event.target.value })}
                  />
                ) : (
                  <div className="space-y-2">
                    {options.map((option) => (
                      <label
                        key={option.id}
                        className="flex items-start gap-3 rounded-lg border p-3 text-sm"
                      >
                        <input
                          type={question.question_type === 'multi_select' ? 'checkbox' : 'radio'}
                          name={`question-${question.id}`}
                          value={option.id}
                          checked={answer.selectedOptions.includes(option.id)}
                          onChange={() => toggleOption(question, option.id)}
                          className="mt-1"
                        />
                        <span dir="auto">{option.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            );
          })}
          <Button type="submit" disabled={phase === 'submitting'}>
            {phase === 'submitting' ? t('assess.student.submitting') : t('assess.student.submit')}
          </Button>
        </form>
      )}
    </div>
  );
}
