'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/Logo';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { useI18n } from '@/components/i18n-provider';
import { Menu, X } from 'lucide-react';
import type { TranslationKey } from '@/i18n';

export function Navbar() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const links: Array<{ href: string; labelKey: TranslationKey }> = [
    { href: '/#about', labelKey: 'nav.aboutCompany' },
    { href: '/#products', labelKey: 'nav.solutions' },
    { href: '/#pilot', labelKey: 'nav.pilot' },
    { href: '/#vision', labelKey: 'nav.vision' },
  ];

  return (
    <nav
      aria-label={t('a11y.primaryNavigation')}
      className="fixed inset-x-0 top-0 z-50 bg-background/80 backdrop-blur-md border-b"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center -me-2" onClick={() => setOpen(false)}>
              <Logo />
            </Link>
            <div className="hidden lg:flex items-center gap-8">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-sm font-semibold hover:text-primary transition-colors"
                >
                  {t(link.labelKey)}
                </Link>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LocaleSwitcher className="hidden sm:inline-flex" />
            <Button
              asChild
              variant="default"
              className="hidden sm:inline-flex rounded-full px-6 py-2 text-sm font-bold shadow-md hover:shadow-primary/20 transition-all"
            >
              <Link href="/#contact">{t('nav.contact')}</Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={open}
              aria-controls="site-mobile-navigation"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? (
                <X className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Menu className="w-6 h-6" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>
      </div>

      {open && (
        <div id="site-mobile-navigation" className="lg:hidden border-t bg-background/95 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="px-2 py-3 text-sm font-semibold hover:text-primary transition-colors"
              >
                {t(link.labelKey)}
              </Link>
            ))}
            <div className="px-2 py-3 sm:hidden">
              <LocaleSwitcher />
            </div>
            <Link
              href="/#contact"
              onClick={() => setOpen(false)}
              className="px-2 py-3 text-sm font-semibold text-primary sm:hidden"
            >
              {t('nav.contact')}
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
