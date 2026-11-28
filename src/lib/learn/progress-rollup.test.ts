import { describe, expect, it } from 'vitest';
import { rollupProgress } from './progress-rollup';

const modules = [
  { id: 'm1', title: 'One', position: 2 },
  { id: 'm2', title: 'Two', position: 1 },
];
const lessons = [
  { id: 'l1', module_id: 'm1', title: 'A', position: 2 },
  { id: 'l2', module_id: 'm1', title: 'B', position: 1 },
  { id: 'l3', module_id: 'm2', title: 'C', position: 1 },
];

describe('LEARN progress rollup', () => {
  it('orders modules and lessons by position', () => {
    const result = rollupProgress('course', 'student', modules, lessons, []);
    expect(result.modules.map((module) => module.moduleId)).toEqual(['m2', 'm1']);
    expect(result.modules[1]?.lessons.map((lesson) => lesson.id)).toEqual(['l2', 'l1']);
    expect(result.nextLessonId).toBe('l3');
  });

  it('rolls completed lessons up to modules and the course', () => {
    const result = rollupProgress('course', 'student', modules, lessons, ['l1', 'l2']);
    expect(result.completedLessons).toBe(2);
    expect(result.totalLessons).toBe(3);
    expect(result.percent).toBe(67);
    expect(result.completedModules).toBe(1);
    expect(result.complete).toBe(false);
    expect(result.nextLessonId).toBe('l3');
  });

  it('treats empty modules as complete and an empty course as complete', () => {
    const result = rollupProgress('course', 'student', modules, [], []);
    expect(result.percent).toBe(100);
    expect(result.complete).toBe(true);
    expect(result.nextLessonId).toBeNull();
    expect(result.modules.every((module) => module.complete)).toBe(true);
  });
});
