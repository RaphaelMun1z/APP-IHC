import type { Course, CourseModule } from '../../domain/models';

export function nextModuleNumber(course: Course | undefined): number {
  return Math.max(0, ...(course?.modulos ?? []).map((module) => module.numero ?? 0)) + 1;
}

export function nextLessonNumber(module: CourseModule | undefined): number {
  return (
    Math.max(
      module?.licoes.length ?? 0,
      ...(module?.curriculo ?? []).map((lesson) => lesson.numero),
    ) + 1
  );
}
