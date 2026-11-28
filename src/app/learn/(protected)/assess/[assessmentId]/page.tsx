import { notFound, redirect } from 'next/navigation';
import { AssessmentTaker } from '@/components/learn/AssessmentTaker';
import { getServerLocale } from '@/i18n/server';
import { requireUser } from '@/lib/auth/context';
import { getAssessmentDetail } from '@/lib/assess/assessment-service';
import { idSchema } from '@/lib/learn/validation';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ assessmentId: string }> };

export default async function AssessmentPage({ params }: PageProps) {
  const { assessmentId } = await params;
  const parsedId = idSchema.safeParse(assessmentId);
  if (!parsedId.success) notFound();

  await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const membership = context.memberships[0];
  if (!context.cmsAdmin && !membership) {
    redirect('/learn/signin?reason=forbidden');
  }
  if (!membership) notFound();

  const detail = await getAssessmentDetail(context, membership.tenantId, parsedId.data).catch(
    () => null,
  );
  if (!detail) notFound();

  return (
    <AssessmentTaker
      tenantId={membership.tenantId}
      assessmentId={detail.assessment.id}
      title={detail.assessment.title}
      instructions={detail.assessment.instructions}
      questions={detail.questions}
      timeLimitSeconds={detail.timeLimitSeconds}
    />
  );
}
