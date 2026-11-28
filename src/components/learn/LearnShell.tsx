'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { useI18n } from '@/components/i18n-provider';
import type { TranslationKey } from '@/i18n';

const NAVIGATION: Array<{ nameKey: TranslationKey; href: string }> = [
  { nameKey: 'learn.nav.teacher', href: '/learn/teacher' },
  { nameKey: 'learn.nav.student', href: '/learn/student' },
  { nameKey: 'assess.nav.assessments', href: '/learn/assess' },
  { nameKey: 'assess.teacher.title', href: '/learn/assess/results' },
  { nameKey: 'connect.nav.messages', href: '/learn/messages' },
  { nameKey: 'connect.nav.notifications', href: '/learn/notifications' },
  { nameKey: 'parent.nav.dashboard', href: '/learn/parent' },
  { nameKey: 'analytics.nav.reports', href: '/learn/analytics' },
  { nameKey: 'specialist.nav.workspace', href: '/learn/specialist' },
];

export function LearnShell({
  children,
  canTeacher = false,
  canStudent = true,
  canParent = false,
  canAnalytics = false,
  canSpecialist = false,
}: {
  children: React.ReactNode;
  canTeacher?: boolean;
  canStudent?: boolean;
  canParent?: boolean;
  canAnalytics?: boolean;
  canSpecialist?: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);

  const items = NAVIGATION.filter((item) => {
    if (item.href === '/learn/parent') return canParent;
    if (item.href === '/learn/analytics') return canAnalytics;
    if (item.href === '/learn/specialist') return canSpecialist;
    if (
      item.href === '/learn/assess' ||
      item.href === '/learn/messages' ||
      item.href === '/learn/notifications'
    ) {
      return canTeacher || canStudent || canParent;
    }
    if (item.href === '/learn/assess/results') return canTeacher;
    return item.href.endsWith('/teacher') ? canTeacher : canStudent;
  });

  const handleSignOut = async () => {
    setSigningOut(true);
    await createClient().auth.signOut();
    router.replace('/learn/signin');
  };

  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 p-4">
          <Link href="/" className="text-lg font-bold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {t('brand.name')}
          </Link>
          <div className="flex items-center gap-3">
            <LocaleSwitcher />
            <Button type="button" variant="ghost" onClick={handleSignOut} disabled={signingOut}>
              {t('auth.signOut')}
            </Button>
          </div>
        </div>
        <nav aria-label={t('learn.nav.primary')} className="mx-auto w-full max-w-6xl px-4">
          <ul className="flex flex-wrap gap-2">
            {items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`block rounded-t-lg px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent'
                    }`}
                  >
                    {t(item.nameKey)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-6xl p-6">
        {children}
      </main>
    </div>
  );
}
