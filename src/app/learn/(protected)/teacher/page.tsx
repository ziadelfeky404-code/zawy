import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TeacherCourseCreate } from '@/components/learn/TeacherCourseCreate';
import { getServerLocale } from '@/i18n/server';
import { formatDate, formatNumber, translate, translateWith } from '@/i18n';
import { requireUser } from '@/lib/auth/context';
import { listAssignments, listSubmissions } from '@/lib/learn/assignment-service';
import { listClasses, listEnrollments } from '@/lib/learn/enrollment-service';
import { listStudentProgress } from '@/lib/learn/progress-service';
import { listCourses } from '@/lib/learn/course-service';

export const dynamic = 'force-dynamic';

const TEACHER_ROLES = new Set(['owner', 'org_admin', 'teacher']);

export default async function TeacherDashboardPage() {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const membership =
    context.memberships.find((item) => TEACHER_ROLES.has(item.role)) ?? context.memberships[0];

  if (!context.cmsAdmin && !membership) {
    redirect('/learn/signin?reason=forbidden');
  }
  if (!membership) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{translate(locale, 'learn.teacher.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'learn.teacher.noCourses')}</p>
      </div>
    );
  }

  const tenantId = membership.tenantId;
  const [courses, classes, assignments, reviewQueue] = await Promise.all([
    listCourses(context, tenantId).catch(() => []),
    listClasses(context, tenantId).catch(() => []),
    listAssignments(context, tenantId).catch(() => []),
    listSubmissions(context, tenantId, { status: 'submitted' }).catch(() => []),
  ]);
  const assignmentTitles = new Map(assignments.map((item) => [item.id, item.title]));

  const classProgress = await Promise.all(
    classes.map(async (classRow) => {
      const enrollments = await listEnrollments(context, tenantId, { classId: classRow.id }).catch(
        () => [],
      );
      const studentIds = [...new Set(enrollments.map((item) => item.student_id))];
      const progress = await Promise.all(
        studentIds.map((studentId) => listStudentProgress(context, tenantId, studentId).catch(() => [])),
      );
      const all = progress.flat();
      const average =
        all.length === 0
          ? 0
          : Math.round(all.reduce((total, item) => total + item.percent, 0) / all.length);
      return { id: classRow.id, name: classRow.name, average, students: studentIds.length };
    }),
  );

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{translate(locale, 'learn.teacher.title')}</h1>
        <p className="text-muted-foreground">{translate(locale, 'learn.teacher.subtitle')}</p>
      </header>

      <section aria-labelledby="teacher-summary-heading">
        <h2 id="teacher-summary-heading" className="sr-only">
          {translate(locale, 'learn.teacher.analytics')}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">{translate(locale, 'learn.teacher.courses')}</p>
              <p className="text-3xl font-bold">{formatNumber(locale, courses.length)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">{translate(locale, 'learn.teacher.classes')}</p>
              <p className="text-3xl font-bold">{formatNumber(locale, classes.length)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">
                {translate(locale, 'learn.teacher.assignmentsToReview')}
              </p>
              <p className="text-3xl font-bold">{formatNumber(locale, reviewQueue.length)}</p>
            </CardContent>
          </Card>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="teacher-create-heading">
          <h2 id="teacher-create-heading" className="mb-4 text-xl font-semibold">
            {translate(locale, 'learn.teacher.quickCreate')}
          </h2>
          <TeacherCourseCreate tenantId={tenantId} locale={locale} />
        </section>

        <section id="review" aria-labelledby="teacher-review-heading">
          <h2 id="teacher-review-heading" className="mb-4 text-xl font-semibold">
            {translate(locale, 'learn.teacher.assignmentsToReview')}
          </h2>
          <Card>
            <CardContent className="pt-6">
              {reviewQueue.length === 0 ? (
                <p className="text-muted-foreground">{translate(locale, 'learn.teacher.noCourses')}</p>
              ) : (
                <ul className="space-y-3">
                  {reviewQueue.map((submission) => (
                    <li key={submission.id} className="rounded-lg border p-3">
                      <p className="font-medium">
                        {assignmentTitles.get(submission.assignment_id) ??
                          translate(locale, 'learn.student.assignments')}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(locale, submission.submitted_at ?? submission.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>
      </div>

      <section id="progress" aria-labelledby="teacher-progress-heading">
        <h2 id="teacher-progress-heading" className="mb-4 text-xl font-semibold">
          {translate(locale, 'learn.teacher.classProgress')}
        </h2>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{translate(locale, 'learn.teacher.analytics')}</CardTitle>
          </CardHeader>
          <CardContent>
            {classProgress.length === 0 ? (
              <p className="text-muted-foreground">{translate(locale, 'learn.teacher.noCourses')}</p>
            ) : (
              <ul className="space-y-3">
                {classProgress.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-4 rounded-lg border p-3">
                    <span className="font-medium">{item.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {translateWith(locale, 'learn.progress.percent', { value: item.average })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="teacher-courses-heading">
        <h2 id="teacher-courses-heading" className="mb-4 text-xl font-semibold">
          {translate(locale, 'learn.teacher.courses')}
        </h2>
        <Card>
          <CardContent className="pt-6">
            {courses.length === 0 ? (
              <p className="text-muted-foreground">{translate(locale, 'learn.teacher.noCourses')}</p>
            ) : (
              <ul className="space-y-3">
                {courses.map((course) => (
                  <li key={course.id} className="flex items-center justify-between gap-4 rounded-lg border p-3">
                    <span className="font-medium">{course.title}</span>
                    <Link
                      href={`/learn/student/courses/${course.id}`}
                      className="text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {translate(locale, 'learn.teacher.viewCourse')}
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
