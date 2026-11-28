import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { getServerLocale } from '@/i18n/server';
import { formatNumber, translate, translateWith } from '@/i18n';
import type { TranslationKey } from '@/i18n';
import { requireUser } from '@/lib/auth/context';
import { listConsentRecords } from '@/lib/governance/governance-service';
import {
  listChildCourses,
  listChildren,
  logParentChildView,
} from '@/lib/governance/parent-service';

export const dynamic = 'force-dynamic';

const CONSENT_KEYS: Record<'pending' | 'granted' | 'withdrawn', TranslationKey> = {
  pending: 'parent.consent.pending',
  granted: 'parent.consent.granted',
  withdrawn: 'parent.consent.withdrawn',
};

type PageProps = { searchParams: Promise<{ child?: string }> };

export default async function ParentDashboardPage({ searchParams }: PageProps) {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const children = await listChildren(context).catch(() => []);
  const { child } = await searchParams;
  // An unknown or unrelated child id always falls back to a linked child.
  const selected = children.find((item) => item.studentId === child) ?? children[0];

  const courses = selected
    ? await listChildCourses(context, selected.tenantId, selected.studentId).catch(() => [])
    : [];
  const consent = selected
    ? await listConsentRecords(context, selected.tenantId, selected.studentId).catch(() => [])
    : [];
  if (selected) await logParentChildView(context, selected.tenantId, selected.studentId);

  const average =
    courses.length === 0
      ? 0
      : Math.round(courses.reduce((total, item) => total + item.rollup.percent, 0) / courses.length);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{translate(locale, 'parent.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'parent.subtitle')}</p>
      </header>

      {children.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground">{translate(locale, 'parent.noChildren')}</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <section aria-labelledby="parent-child-heading">
            <h2 id="parent-child-heading" className="mb-4 text-xl font-semibold">
              {translate(locale, 'parent.selectChild')}
            </h2>
            <nav aria-label={translate(locale, 'parent.selectChild')}>
              <ul className="flex flex-wrap gap-2">
                {children.map((item) => {
                  const active = item.studentId === selected?.studentId;
                  return (
                    <li key={item.studentId}>
                      <Link
                        href={`/learn/parent?child=${encodeURIComponent(item.studentId)}`}
                        aria-current={active ? 'page' : undefined}
                        className={`block rounded-lg px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'border hover:bg-accent'
                        }`}
                      >
                        {item.displayName}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="parent-progress-heading">
              <h2 id="parent-progress-heading" className="mb-4 text-xl font-semibold">
                {translate(locale, 'parent.progress')}
              </h2>
              <Card>
                <CardContent className="space-y-4 pt-6">
                  <p className="text-3xl font-bold">
                    {translateWith(locale, 'learn.progress.percent', { value: average })}
                  </p>
                  {courses.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {translate(locale, 'parent.noCourses')}
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {courses.map((course) => (
                        <li
                          key={course.enrollmentId}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                        >
                          <span className="font-medium">{course.title}</span>
                          <span className="text-sm text-muted-foreground">
                            {translateWith(locale, 'learn.progress.percent', {
                              value: course.rollup.percent,
                            })}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {translateWith(locale, 'learn.progress.lessonsCompleted', {
                              completed: formatNumber(locale, course.rollup.completedLessons),
                              total: formatNumber(locale, course.rollup.totalLessons),
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>

            <section aria-labelledby="parent-consent-heading">
              <h2 id="parent-consent-heading" className="mb-4 text-xl font-semibold">
                {translate(locale, 'parent.consent')}
              </h2>
              <Card>
                <CardContent className="pt-6">
                  {consent.length === 0 ? (
                    <p className="text-muted-foreground">{translate(locale, 'parent.noConsent')}</p>
                  ) : (
                    <ul className="space-y-3">
                      {consent.map((record) => (
                        <li
                          key={record.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                        >
                          <span className="font-medium" dir="auto">
                            {record.purpose}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {translate(locale, CONSENT_KEYS[record.status])}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>
          </div>

          {selected?.canMessage && (
            <section aria-labelledby="parent-messages-heading">
              <h2 id="parent-messages-heading" className="mb-4 text-xl font-semibold">
                {translate(locale, 'parent.messages')}
              </h2>
              <Card>
                <CardContent className="pt-6">
                  <Link
                    href="/learn/messages"
                    className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {translate(locale, 'parent.openMessages')}
                  </Link>
                </CardContent>
              </Card>
            </section>
          )}
        </>
      )}
    </div>
  );
}
