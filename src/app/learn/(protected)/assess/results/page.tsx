import { redirect } from 'next/navigation';
import { AssessmentReviewQueue, type ReviewItem } from '@/components/learn/AssessmentReviewQueue';
import { getServerLocale } from '@/i18n/server';
import { translate } from '@/i18n';
import { requireUser } from '@/lib/auth/context';
import { listPendingResults } from '@/lib/assess/assessment-service';

export const dynamic = 'force-dynamic';

const TEACHER_ROLES = new Set(['owner', 'org_admin', 'teacher']);

export default async function AssessmentResultsPage() {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const membership =
    context.memberships.find((item) => TEACHER_ROLES.has(item.role)) ?? context.memberships[0];

  if (!context.cmsAdmin && !membership) {
    redirect('/learn/signin?reason=forbidden');
  }
  if (!membership && !context.cmsAdmin) {
    redirect('/learn/signin?reason=forbidden');
  }

  const pending = membership
    ? await listPendingResults(context, membership.tenantId).catch(() => [])
    : [];
  const items: ReviewItem[] = pending.map((item) => ({
    resultId: item.result.id,
    attemptNumber: item.attemptNumber,
    studentId: item.studentId,
    assessmentTitle: item.assessmentTitle,
    provisionalScore: item.result.provisional_score,
    maxScore: item.maxScore,
  }));

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{translate(locale, 'assess.teacher.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'assess.teacher.subtitle')}</p>
      </header>
      <AssessmentReviewQueue
        tenantId={membership?.tenantId ?? ''}
        items={items}
      />
    </div>
  );
}
