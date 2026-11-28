import { ar, en, type TranslationKey } from './dictionaries';

export type { TranslationKey } from './dictionaries';

export const locales = ['ar', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'ar';
export const localeCookieName = 'NEXT_LOCALE';

export type Dictionary = Record<TranslationKey, string>;

export function isLocale(value: string | undefined | null): value is Locale {
  return value === 'ar' || value === 'en';
}

export function directionFor(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function getDictionary(locale: Locale): Dictionary {
  return locale === 'ar' ? ar : en;
}

export function translate(locale: Locale, key: TranslationKey): string {
  return getDictionary(locale)[key] ?? getDictionary(defaultLocale)[key] ?? key;
}

/** Substitutes `{name}` placeholders without evaluating user input as markup. */
export function interpolate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match,
  );
}

export function translateWith(
  locale: Locale,
  key: TranslationKey,
  values: Record<string, string | number>,
): string {
  return interpolate(translate(locale, key), values);
}

/** Intl helpers: explicit locale + timezone, never runtime-default formatting. */
export function formatDate(
  locale: Locale,
  value: string | number | Date,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
  timeZone = 'Africa/Cairo',
): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    ...options,
    timeZone,
    calendar: 'gregory',
    numberingSystem: locale === 'ar' ? 'arab' : 'latn',
  }).format(new Date(value));
}

export function formatNumber(
  locale: Locale,
  value: number,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    ...options,
    numberingSystem: locale === 'ar' ? 'arab' : 'latn',
  }).format(value);
}

export function bidiIsolate(value: string): string {
  return `\u2068${value}\u2069`;
}
