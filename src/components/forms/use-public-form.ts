'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import { useI18n } from '@/components/i18n-provider';
import {
  parseApiError,
  parseApiFieldErrors,
  parseApiSuccessMessage,
} from './public-form-api';

export type FormPhase = 'idle' | 'submitting' | 'success' | 'error';

export type PublicFormState<T extends Record<string, string>> = {
  values: T;
  setValue: <K extends keyof T>(key: K, value: T[K]) => void;
  reset: () => void;
  phase: FormPhase;
  message: string;
  fieldErrors: Record<string, string>;
  honeypot: string;
  setHoneypot: (value: string) => void;
  submit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
};

/**
 * Shared submission lifecycle for public forms: consent-free payload assembly,
 * honeypot, timing signal, localized envelope parsing and reset-on-success.
 */
export function usePublicForm<T extends Record<string, string>>(options: {
  endpoint: string;
  initialValues: T;
}): PublicFormState<T> {
  const { t } = useI18n();
  const { endpoint, initialValues } = options;
  const initialRef = useRef(initialValues);

  const [values, setValues] = useState<T>(initialValues);
  const [honeypot, setHoneypot] = useState('');
  const [startedAt] = useState(() => Date.now());
  const [phase, setPhase] = useState<FormPhase>('idle');
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const setValue = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!current[String(key)]) return current;
      const next = { ...current };
      delete next[String(key)];
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setValues(initialRef.current);
    setHoneypot('');
    setFieldErrors({});
    setMessage('');
    setPhase('idle');
  }, []);

  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setPhase('submitting');
      setMessage('');
      setFieldErrors({});

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...values, website: honeypot, started_at: startedAt }),
        });
        const payload: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          setFieldErrors(parseApiFieldErrors(payload));
          setMessage(parseApiError(payload, t('form.error.generic')));
          setPhase('error');
          return;
        }

        setMessage(parseApiSuccessMessage(payload, t('form.success')));
        setValues(initialRef.current);
        setHoneypot('');
        setPhase('success');
      } catch {
        setMessage(t('form.error.generic'));
        setPhase('error');
      }
    },
    [endpoint, honeypot, startedAt, t, values],
  );

  return {
    values,
    setValue,
    reset,
    phase,
    message,
    fieldErrors,
    honeypot,
    setHoneypot,
    submit,
  };
}
