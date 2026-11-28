'use client';

import Link from 'next/link';
import { Mail, Phone, MessageCircle } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useI18n } from '@/components/i18n-provider';
import { getDefaultContent } from '@/i18n/default-content';
import type { TranslationKey } from '@/i18n';

interface FooterProps {
  email?: string;
  phone?: string;
}

export function Footer({ email, phone }: FooterProps) {
  const { t, tp, locale } = useI18n();
  const content = getDefaultContent(locale).footer;

  const links: Array<{ href: string; labelKey: TranslationKey }> = [
    { href: '/#about', labelKey: 'nav.aboutCompany' },
    { href: '/#products', labelKey: 'nav.products' },
    { href: '/#pilot', labelKey: 'nav.pilot' },
    { href: '/#contact', labelKey: 'nav.contact' },
  ];

  return (
    <footer className="bg-white border-t pt-20 pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-4 gap-12 mb-16">
          <div className="col-span-2">
            <Link href="/" className="mb-4 block">
              <Logo className="items-start -ms-6" />
            </Link>
            <p className="text-muted-foreground max-w-sm leading-relaxed mt-4">
              {content.description}
            </p>
          </div>
          <div>
            <h2 className="font-bold mb-6 text-foreground">{t('footer.quickLinks')}</h2>
            <ul className="space-y-4 text-sm">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    {t(link.labelKey)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-bold mb-6 text-foreground">{t('nav.contact')}</h2>
            <div className="flex gap-3">
              {email && (
                <a
                  href={`mailto:${email}`}
                  aria-label={tp('footer.emailUs', { value: email })}
                  className="w-10 h-10 rounded-full border flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary transition-all"
                >
                  <Mail className="w-5 h-5" aria-hidden="true" />
                </a>
              )}
              {phone && (
                <a
                  href={`tel:${phone.replace(/\s/g, '')}`}
                  aria-label={tp('footer.callUs', { value: phone })}
                  className="w-10 h-10 rounded-full border flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary transition-all"
                  dir="ltr" lang="en"
                >
                  <Phone className="w-5 h-5" aria-hidden="true" />
                </a>
              )}
              <Link
                href="/#contact"
                aria-label={t('footer.messageUs')}
                className="w-10 h-10 rounded-full border flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary transition-all"
              >
                <MessageCircle className="w-5 h-5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
        <div className="border-t pt-8 flex flex-col sm:flex-row justify-between gap-4 text-sm text-muted-foreground">
          <p>{tp('footer.rights', { year: new Date().getFullYear() })}</p>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-primary">
              {t('footer.privacy')}
            </Link>
            <Link href="/terms" className="hover:text-primary">
              {t('footer.terms')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
