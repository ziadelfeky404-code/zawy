'use client';

import Link from 'next/link';
import { useI18n } from '@/components/i18n-provider';
import { locales, type Locale } from '@/i18n';
import { cn } from '@/lib/utils';

const endonymKey: Record<Locale, 'locale.arabicEndonym' | 'locale.englishEndonym'> = {
  ar: 'locale.arabicEndonym',
  en: 'locale.englishEndonym',
};

export function LocaleSwitcher({ className }: { className?: string }) {
  const { locale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t('a11y.language')}
      className={cn('inline-flex items-center rounded-full border border-border/60 p-0.5', className)}
    >
      {locales.map((item) => (
        <Link
          key={item}
          href={`?lang=${item}`}
          hrefLang={item}
          lang={item}
          scroll={false}
          aria-current={locale === item ? 'true' : undefined}
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            locale === item
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t(endonymKey[item])}
        </Link>
      ))}
    </div>
  );
}
