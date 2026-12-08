import { teachingAssignments } from '../../../../domain/academic-records';
import { isCatalog, legacyCatalog, legacyStudents } from './catalog';
import { buildDemoData, demoCourse, demoTeacher } from './demo-data';
import { storageKeys } from './storage-keys';
import type { StorageService } from './storage.service';
import {
  isAssessments,
  isAttendance,
  isClasses,
  isLegacyAssessments,
  isLessons,
  isPinnedClassIds,
  isStudents,
  normalizeAttendance,
} from './validators';

const oldClassIds = new Set(['6a', '6b', '7a', '7b']);
const oldLessons = new Set([...oldClassIds].map((id) => `demo-aula-${id}`));

export function initializeDemoData(storage: StorageService): void {
  storage.initialize(storageKeys.demoDataset, 2, (previouslyInitialized) => {
    const savedCatalog = storage.read(storageKeys.catalog, legacyCatalog, isCatalog);
    const catalog = {
      ...savedCatalog,
      cursos: savedCatalog.cursos.map((course) =>
        course.id === demoCourse.id ? { ...course, nome: demoCourse.nome } : course,
      ),
    };
    if (previouslyInitialized) return [[storageKeys.catalog, catalog]];

    const demo = buildDemoData();
    const savedClasses = storage.read(storageKeys.classes, [], isClasses);
    const classes = savedClasses.filter(({ id }) => !oldClassIds.has(id));
    const lessons = storage.read(storageKeys.lessons, [], isLessons);
    const keptLessons = lessons.filter(({ turmaId }) => !oldClassIds.has(turmaId));
    const removedLessonIds = new Set([
      ...oldLessons,
      ...lessons.filter(({ turmaId }) => oldClassIds.has(turmaId)).map(({ id }) => id),
    ]);
    const attendance = Object.fromEntries(
      Object.entries(
        storage.read(storageKeys.attendance, {}, isAttendance, normalizeAttendance),
      ).filter(([id]) => !oldClassIds.has(id)),
    );
    const legacyAssessments = Object.fromEntries(
      Object.entries(storage.read(storageKeys.assessments, {}, isLegacyAssessments)).filter(
        ([id]) => !oldClassIds.has(id),
      ),
    );
    const assessments = Object.fromEntries(
      Object.entries(storage.read(storageKeys.lessonAssessments, {}, isAssessments)).filter(
        ([id]) => !removedLessonIds.has(id),
      ),
    );
    const pinned = storage
      .read(storageKeys.pinnedClasses, [], isPinnedClassIds)
      .filter((id) => !oldClassIds.has(id));

    // The previous release could seed 2026-1 without a marker. Keep edits and deletions in that copy.
    const hasDemoCatalog = catalog.cursos.some(({ id }) => id === demoCourse.id);
    const newClasses =
      hasDemoCatalog && savedClasses.length === classes.length
        ? []
        : demo.classes.filter(({ id }) => !classes.some((group) => group.id === id));
    const newClassIds = new Set(newClasses.map(({ id }) => id));
    const newLessons = demo.lessons.filter(({ turmaId }) => newClassIds.has(turmaId));

    const knownRecords = [
      ...Object.values(assessments),
      ...Object.values(legacyAssessments).flatMap((byDate) => Object.values(byDate)),
    ];
    const studentIds = new Set([
      ...classes.flatMap(({ alunoIds }) => alunoIds),
      ...knownRecords.flatMap(({ alunos }) => alunos.map(({ id }) => id)),
      ...Object.values(attendance).flatMap((byDate) =>
        Object.values(byDate).flatMap((day) => Object.keys(day)),
      ),
    ]);
    const courseIds = new Set([...classes, ...keptLessons].map(({ cursoId }) => cursoId));
    const teacherIds = new Set([
      ...classes.flatMap((group) =>
        teachingAssignments(group).map(({ professorId }) => professorId),
      ),
      ...[...keptLessons, ...knownRecords].map(({ professorId }) => professorId),
    ]);

    const students = storage.read(storageKeys.students, legacyStudents, isStudents);
    const keptStudents = students.filter(
      (student) => studentIds.has(student.id) || !unchangedExample(student, legacyStudents),
    );
    const courses = catalog.cursos.filter(
      (course) => courseIds.has(course.id) || !unchangedExample(course, legacyCatalog.cursos),
    );
    const teachers = catalog.professores.filter(
      (teacher) =>
        teacher.id !== demoTeacher.id &&
        (teacherIds.has(teacher.id) || !unchangedExample(teacher, legacyCatalog.professores)),
    );

    return [
      [storageKeys.classes, [...newClasses, ...classes]],
      [
        storageKeys.catalog,
        {
          ...catalog,
          cursos: hasDemoCatalog ? courses : [demoCourse, ...courses],
          professores: [demoTeacher, ...teachers],
        },
      ],
      [
        storageKeys.students,
        newClasses.length
          ? [
              ...demo.students.filter(
                ({ id }) => !keptStudents.some((student) => student.id === id),
              ),
              ...keptStudents,
            ]
          : keptStudents,
      ],
      [storageKeys.lessons, [...newLessons, ...keptLessons]],
      [
        storageKeys.attendance,
        {
          ...Object.fromEntries(newClasses.map(({ id }) => [id, demo.attendance[id]])),
          ...attendance,
        },
      ],
      [
        storageKeys.lessonAssessments,
        {
          ...Object.fromEntries(
            newLessons.flatMap(({ id }) =>
              demo.assessments[id] ? [[id, demo.assessments[id]]] : [],
            ),
          ),
          ...assessments,
        },
      ],
      [storageKeys.assessments, legacyAssessments],
      [storageKeys.pinnedClasses, pinned],
    ];
  });
}

function unchangedExample<T extends { readonly id: string }>(
  record: T,
  examples: readonly T[],
): boolean {
  const original = examples.find(({ id }) => id === record.id);
  return original !== undefined && JSON.stringify(original) === JSON.stringify(record);
}
