'use client';

import { createContext, useContext, useMemo } from 'react';
import {
  directionFor,
  formatDate as formatDateForLocale,
  formatNumber as formatNumberForLocale,
  translate,
  translateWith,
  type Locale,
  type TranslationKey,
} from '@/i18n';

type I18nValue = {
  locale: Locale;
  dir: 'rtl' | 'ltr';
  t: (key: TranslationKey) => string;
  tp: (key: TranslationKey, values: Record<string, string | number>) => string;
  formatDate: (
    value: string | number | Date,
    options?: Intl.DateTimeFormatOptions,
    timeZone?: string,
  ) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const value = useMemo<I18nValue>(
    () => ({
      locale,
      dir: directionFor(locale),
      t: (key) => translate(locale, key),
      tp: (key, values) => translateWith(locale, key, values),
      formatDate: (dateValue, options, timeZone) =>
        formatDateForLocale(locale, dateValue, options, timeZone),
      formatNumber: (numberValue, options) =>
        formatNumberForLocale(locale, numberValue, options),
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}
