import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { getServerLocale } from '@/i18n/server';
import { formatDate, translate } from '@/i18n';
import { requireUser } from '@/lib/auth/context';
import { listAssessments } from '@/lib/assess/assessment-service';

export const dynamic = 'force-dynamic';

export default async function AssessmentsPage() {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const membership = context.memberships[0];
  if (!context.cmsAdmin && !membership) {
    redirect('/learn/signin?reason=forbidden');
  }

  const assessments = membership
    ? await listAssessments(context, membership.tenantId, 'published').catch(() => [])
    : [];

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{translate(locale, 'assess.student.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'assess.student.subtitle')}</p>
      </header>

      <section aria-labelledby="assessment-list-heading">
        <h2 id="assessment-list-heading" className="sr-only">
          {translate(locale, 'assess.student.title')}
        </h2>
        <Card>
          <CardContent className="pt-6">
            {assessments.length === 0 ? (
              <p className="text-muted-foreground">
                {translate(locale, 'assess.student.noAssessments')}
              </p>
            ) : (
              <ul className="space-y-3">
                {assessments.map((assessment) => (
                  <li
                    key={assessment.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div>
                      <p className="font-medium">{assessment.title}</p>
                      {assessment.due_at && (
                        <p className="text-sm text-muted-foreground">
                          {translate(locale, 'learn.student.due')}:{' '}
                          {formatDate(locale, assessment.due_at)}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/learn/assess/${assessment.id}`}
                      className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {translate(locale, 'assess.student.start')}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
