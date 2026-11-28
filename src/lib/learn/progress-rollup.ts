/** Pure lesson → module → course progress rules shared by services and tests. */

export type ProgressModuleInput = {
  id: string;
  title: string;
  position: number;
};

export type ProgressLessonInput = {
  id: string;
  module_id: string;
  title: string;
  position: number;
};

export type ModuleProgress = {
  moduleId: string;
  title: string;
  position: number;
  completedLessons: number;
  totalLessons: number;
  percent: number;
  complete: boolean;
  lessons: Array<{
    id: string;
    title: string;
    position: number;
    completed: boolean;
  }>;
};

export type CourseProgressRollup = {
  courseId: string;
  studentId: string;
  completedLessons: number;
  totalLessons: number;
  completedModules: number;
  totalModules: number;
  percent: number;
  complete: boolean;
  nextLessonId: string | null;
  nextLessonTitle: string | null;
  modules: ModuleProgress[];
};

function percent(completed: number, total: number): number {
  if (total === 0) return 100;
  return Math.round((completed * 100) / total);
}

export function rollupProgress(
  courseId: string,
  studentId: string,
  modules: ProgressModuleInput[],
  lessons: ProgressLessonInput[],
  completedLessonIds: Iterable<string>,
): CourseProgressRollup {
  const completed = new Set(completedLessonIds);
  const sortedModules = [...modules].sort(
    (a, b) => a.position - b.position || a.id.localeCompare(b.id),
  );
  const moduleOrder = new Map(sortedModules.map((module, index) => [module.id, index]));
  const sortedLessons = [...lessons].sort(
    (a, b) =>
      (moduleOrder.get(a.module_id) ?? Number.MAX_SAFE_INTEGER) -
        (moduleOrder.get(b.module_id) ?? Number.MAX_SAFE_INTEGER) ||
      a.position - b.position ||
      a.id.localeCompare(b.id),
  );

  const moduleProgress: ModuleProgress[] = sortedModules.map((module) => {
    const moduleLessons = sortedLessons
      .filter((lesson) => lesson.module_id === module.id)
      .map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        position: lesson.position,
        completed: completed.has(lesson.id),
      }));
    const completedLessons = moduleLessons.filter((lesson) => lesson.completed).length;
    const totalLessons = moduleLessons.length;

    return {
      moduleId: module.id,
      title: module.title,
      position: module.position,
      completedLessons,
      totalLessons,
      percent: percent(completedLessons, totalLessons),
      complete: totalLessons === 0 || completedLessons === totalLessons,
      lessons: moduleLessons,
    };
  });

  const totalLessons = sortedLessons.length;
  const completedLessons = sortedLessons.filter((lesson) => completed.has(lesson.id)).length;
  const nextLesson = sortedLessons.find((lesson) => !completed.has(lesson.id));

  return {
    courseId,
    studentId,
    completedLessons,
    totalLessons,
    completedModules: moduleProgress.filter((module) => module.complete).length,
    totalModules: moduleProgress.length,
    percent: percent(completedLessons, totalLessons),
    complete: totalLessons === 0 || completedLessons === totalLessons,
    nextLessonId: nextLesson?.id ?? null,
    nextLessonTitle: nextLesson?.title ?? null,
    modules: moduleProgress,
  };
}
