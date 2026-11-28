import { describe, expect, it } from 'vitest';
import {
  bidiIsolate,
  defaultLocale,
  directionFor,
  formatNumber,
  isLocale,
  translate,
} from './index';

describe('i18n primitives', () => {
  it('exposes Arabic as the default locale with logical direction', () => {
    expect(defaultLocale).toBe('ar');
    expect(directionFor('ar')).toBe('rtl');
    expect(directionFor('en')).toBe('ltr');
  });

  it('narrows locale values strictly', () => {
    expect(isLocale('ar')).toBe(true);
    expect(isLocale('en')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it('translates shared keys in both locales', () => {
    expect(translate('ar', 'common.save')).toBe('حفظ');
    expect(translate('en', 'common.save')).toBe('Save');
  });

  it('formats numbers with explicit locale and numbering system', () => {
    expect(formatNumber('en', 1234.5)).toBe('1,234.5');
    expect(formatNumber('ar', 1234.5)).not.toBe('1,234.5');
  });

  it('isolates mixed-direction strings', () => {
    expect(bidiIsolate('ZAWY')).toBe('\u2068ZAWY\u2069');
  });
});
