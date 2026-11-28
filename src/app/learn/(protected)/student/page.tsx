import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { getServerLocale } from '@/i18n/server';
import { formatDate, formatNumber, translate, translateWith } from '@/i18n';
import { requireUser } from '@/lib/auth/context';
import { listAssignments, listSubmissions } from '@/lib/learn/assignment-service';
import { listStudentCourses } from '@/lib/learn/enrollment-service';
import { getCourseProgress, type CourseProgressRollup } from '@/lib/learn/progress-service';
import type { SubmissionRow } from '@/lib/learn/assignment-service';
import type { TranslationKey } from '@/i18n';

export const dynamic = 'force-dynamic';

const SUBMISSION_KEYS: Record<SubmissionRow['status'], TranslationKey> = {
  draft: 'learn.submission.status.draft',
  submitted: 'learn.submission.status.submitted',
  reviewed: 'learn.submission.status.reviewed',
  returned: 'learn.submission.status.returned',
};

export default async function StudentDashboardPage() {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const membership =
    context.memberships.find((item) => item.role === 'student') ?? context.memberships[0];

  if (!context.cmsAdmin && !membership) {
    redirect('/learn/signin?reason=forbidden');
  }
  if (!membership) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{translate(locale, 'learn.student.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'learn.student.noCourses')}</p>
      </div>
    );
  }

  const tenantId = membership.tenantId;
  const [enrolled, assignments, submissions] = await Promise.all([
    listStudentCourses(context, tenantId).catch(() => []),
    listAssignments(context, tenantId, { status: 'published' }).catch(() => []),
    listSubmissions(context, tenantId, { studentId: context.userId }).catch(() => []),
  ]);

  const progress = await Promise.all(
    enrolled.map(async (item) =>
      (await getCourseProgress(context, item.course.id, context.userId).catch(() => null)) as
        | CourseProgressRollup
        | null,
    ),
  );
  const validProgress = progress.filter((item): item is CourseProgressRollup => item !== null);
  const next = validProgress.find((item) => item.nextLessonId);
  const nextCourse = next ? enrolled.find((item) => item.course.id === next.courseId) : undefined;
  const average =
    validProgress.length === 0
      ? 0
      : Math.round(
          validProgress.reduce((total, item) => total + item.percent, 0) / validProgress.length,
        );
  const completedLessons = validProgress.reduce((total, item) => total + item.completedLessons, 0);
  const totalLessons = validProgress.reduce((total, item) => total + item.totalLessons, 0);
  const submissionByAssignment = new Map(submissions.map((item) => [item.assignment_id, item]));

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{translate(locale, 'learn.student.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'learn.student.subtitle')}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="student-next-heading">
          <h2 id="student-next-heading" className="mb-4 text-xl font-semibold">
            {translate(locale, 'learn.student.nextLesson')}
          </h2>
          <Card>
            <CardContent className="pt-6">
              {next && nextCourse ? (
                <div className="space-y-4">
                  <p className="text-lg font-medium">{next.nextLessonTitle}</p>
                  <p className="text-sm text-muted-foreground">{nextCourse.course.title}</p>
                  <Link
                    href={`/learn/student/courses/${next.courseId}?lesson=${next.nextLessonId}`}
                    className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {translate(locale, 'learn.student.startLesson')}
                  </Link>
                </div>
              ) : (
                <p className="text-muted-foreground">{translate(locale, 'learn.student.noCourses')}</p>
              )}
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="student-progress-heading">
          <h2 id="student-progress-heading" className="mb-4 text-xl font-semibold">
            {translate(locale, 'learn.student.progress')}
          </h2>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold">
                {translateWith(locale, 'learn.progress.percent', { value: average })}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {translateWith(locale, 'learn.progress.lessonsCompleted', {
                  completed: formatNumber(locale, completedLessons),
                  total: formatNumber(locale, totalLessons),
                })}
              </p>
            </CardContent>
          </Card>
        </section>
      </div>

      <section aria-labelledby="student-assignments-heading">
        <h2 id="student-assignments-heading" className="mb-4 text-xl font-semibold">
          {translate(locale, 'learn.student.assignments')}
        </h2>
        <Card>
          <CardContent className="pt-6">
            {assignments.length === 0 ? (
              <p className="text-muted-foreground">{translate(locale, 'learn.student.noAssignments')}</p>
            ) : (
              <ul className="space-y-3">
                {assignments.map((assignment) => {
                  const submission = submissionByAssignment.get(assignment.id);
                  return (
                    <li
                      key={assignment.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <div>
                        <p className="font-medium">{assignment.title}</p>
                        {assignment.due_at && (
                          <p className="text-sm text-muted-foreground">
                            {translate(locale, 'learn.student.due')}:{' '}
                            {formatDate(locale, assignment.due_at)}
                          </p>
                        )}
                      </div>
                      {submission && (
                        <p className="text-sm text-muted-foreground">
                          {translate(locale, SUBMISSION_KEYS[submission.status])}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="student-courses-heading">
        <h2 id="student-courses-heading" className="mb-4 text-xl font-semibold">
          {translate(locale, 'learn.student.lessonList')}
        </h2>
        <Card>
          <CardContent className="pt-6">
            {enrolled.length === 0 ? (
              <p className="text-muted-foreground">{translate(locale, 'learn.student.noCourses')}</p>
            ) : (
              <ul className="space-y-3">
                {enrolled.map((item) => (
                  <li key={item.enrollment.id} className="flex items-center justify-between gap-4 rounded-lg border p-3">
                    <span className="font-medium">{item.course.title}</span>
                    <Link
                      href={`/learn/student/courses/${item.course.id}`}
                      className="text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {translate(locale, 'learn.student.viewCourse')}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="student-accessibility-heading">
        <h2 id="student-accessibility-heading" className="mb-4 text-xl font-semibold">
          {translate(locale, 'learn.student.accessibility')}
        </h2>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">
              {translate(locale, 'learn.student.accessibilityHint')}
            </p>
            <Link
              href="/learn/accessibility"
              className="mt-3 inline-flex rounded-lg border px-4 py-2 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {translate(locale, 'learn.student.accessibility')}
            </Link>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
