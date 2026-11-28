import { redirect } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { LessonProgressButton } from '@/components/learn/LessonProgressButton';
import { getServerLocale } from '@/i18n/server';
import { translate, translateWith } from '@/i18n';
import { requireUser } from '@/lib/auth/context';
import { getCourseTree } from '@/lib/learn/course-service';
import { getCourseProgress } from '@/lib/learn/progress-service';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ lesson?: string }>;
};

export default async function StudentCoursePage({ params, searchParams }: PageProps) {
  const locale = await getServerLocale();
  const context = await requireUser().catch(() => redirect('/learn/signin'));
  const { courseId } = await params;
  const { lesson: requestedLessonId } = await searchParams;

  const [tree, progress] = await Promise.all([
    getCourseTree(context, courseId).catch(() => null),
    getCourseProgress(context, courseId).catch(() => null),
  ]);
  if (!tree) redirect('/learn/student');

  const tenantId = tree.course.tenant_id;
  const completedIds = new Set(
    progress?.modules.flatMap((module) =>
      module.lessons.filter((lesson) => lesson.completed).map((lesson) => lesson.id),
    ) ?? [],
  );
  const activeLessonId =
    requestedLessonId && completedIds.has(requestedLessonId) === false
      ? requestedLessonId
      : (progress?.nextLessonId ?? null);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{tree.course.title}</h1>
        {tree.course.description && <p className="text-muted-foreground">{tree.course.description}</p>}
        {progress && (
          <p className="text-sm text-muted-foreground">
            {translateWith(locale, 'learn.progress.percent', { value: progress.percent })}
          </p>
        )}
      </header>

      {tree.modules.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-muted-foreground">
            {translate(locale, 'learn.student.noCourses')}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {tree.modules.map((module) => (
            <section key={module.id} aria-labelledby={`module-${module.id}`}>
              <h2 id={`module-${module.id}`} className="mb-3 text-xl font-semibold">
                {module.title}
              </h2>
              <Card>
                <CardContent className="pt-6">
                  <ul className="space-y-4">
                    {module.lessons.map((lesson) => {
                      const completed = completedIds.has(lesson.id);
                      const active = lesson.id === activeLessonId;
                      return (
                        <li
                          key={lesson.id}
                          className={`rounded-lg border p-4 ${active ? 'border-primary bg-primary/5' : ''}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="font-medium">{lesson.title}</p>
                              {completed && (
                                <p className="text-sm text-muted-foreground">
                                  {translate(locale, 'learn.progress.completed')}
                                </p>
                              )}
                            </div>
                            {active && (
                              <LessonProgressButton
                                lessonId={lesson.id}
                                tenantId={tenantId}
                                completed={completed}
                              />
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
