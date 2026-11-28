'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { FormPhase } from './use-public-form';

type FieldBase = {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  wrapperClassName?: string;
  labelClassName?: string;
};

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(
    (value): value is string => value !== null,
  );
  return ids.length > 0 ? ids.join(' ') : undefined;
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  wrapperClassName,
  labelClassName,
  children,
}: FieldBase & { children: ReactNode }) {
  return (
    <div className={cn('space-y-2', wrapperClassName)}>
      <label
        htmlFor={id}
        className={cn('block text-sm font-semibold ms-1', labelClassName)}
      >
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  id,
  label,
  error,
  hint,
  wrapperClassName,
  labelClassName,
  inputClassName,
  ...inputProps
}: FieldBase &
  Omit<ComponentProps<'input'>, 'id' | 'className'> & { inputClassName?: string }) {
  const invalid = error ? true : undefined;
  return (
    <FieldFrame
      id={id}
      label={label}
      error={error}
      hint={hint}
      wrapperClassName={wrapperClassName}
      labelClassName={labelClassName}
    >
      <Input
        {...inputProps}
        id={id}
        aria-invalid={invalid}
        aria-describedby={describedBy(id, hint, error)}
        className={inputClassName}
      />
    </FieldFrame>
  );
}

export function TextareaField({
  id,
  label,
  error,
  hint,
  wrapperClassName,
  labelClassName,
  textareaClassName,
  ...textareaProps
}: FieldBase &
  Omit<ComponentProps<'textarea'>, 'id' | 'className'> & {
    textareaClassName?: string;
  }) {
  const invalid = error ? true : undefined;
  return (
    <FieldFrame
      id={id}
      label={label}
      error={error}
      hint={hint}
      wrapperClassName={wrapperClassName}
      labelClassName={labelClassName}
    >
      <Textarea
        {...textareaProps}
        id={id}
        aria-invalid={invalid}
        aria-describedby={describedBy(id, hint, error)}
        className={textareaClassName}
      />
    </FieldFrame>
  );
}

export function SelectField({
  id,
  label,
  error,
  hint,
  options,
  wrapperClassName,
  labelClassName,
  selectClassName,
  ...selectProps
}: FieldBase &
  Omit<ComponentProps<'select'>, 'id' | 'className'> & {
    options: Array<{ value: string; label: string }>;
    selectClassName?: string;
  }) {
  const invalid = error ? true : undefined;
  return (
    <FieldFrame
      id={id}
      label={label}
      error={error}
      hint={hint}
      wrapperClassName={wrapperClassName}
      labelClassName={labelClassName}
    >
      <select
        {...selectProps}
        id={id}
        aria-invalid={invalid}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(
          'flex h-10 w-full rounded-xl border border-border/60 bg-background/50 px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
          selectClassName,
        )}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldFrame>
  );
}

/** A single stable live region keeps status changes announceable by AT. */
export function FormStatus({
  phase,
  message,
  className,
}: {
  phase: FormPhase;
  message: string;
  className?: string;
}) {
  return (
    <div
      aria-live={phase === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      aria-busy={phase === 'submitting'}
      className={cn('min-h-5 text-sm', className)}
    >
      {message}
    </div>
  );
}

export function HoneypotField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name="website"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
