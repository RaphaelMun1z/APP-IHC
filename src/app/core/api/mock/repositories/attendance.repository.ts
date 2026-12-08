import { Injectable, computed, inject } from '@angular/core';
import { StorageService } from '../data/storage.service';
import { storageKeys } from '../data/storage-keys';
import { isAttendance, normalizeAttendance } from '../data/validators';
import type { AttendanceData, AttendanceDay } from '../../../../domain/models';
import { MockClassesRepository } from './classes.repository';
import { MockLessonsRepository } from './lessons.repository';

@Injectable({ providedIn: 'root' })
export class MockAttendanceRepository {
  private readonly storage = inject(StorageService);
  private readonly classes = inject(MockClassesRepository);
  private readonly lessons = inject(MockLessonsRepository);
  private readonly all = this.storage.collection<AttendanceData>(
    storageKeys.attendance,
    {},
    isAttendance,
    normalizeAttendance,
  );
  readonly records = computed<AttendanceData>(() =>
    Object.fromEntries(
      this.classes.accessible().map((group) => [group.id, this.all()[group.id] ?? {}]),
    ),
  );
  saveMonth(classId: string, days: Readonly<Record<string, AttendanceDay>>): void {
    const group = this.classes.require(classId, true);
    const previous = this.all()[classId] ?? {};
    const lessonDates = new Set(
      this.lessons
        .records()
        .filter(({ turmaId }) => turmaId === classId)
        .map(({ data }) => data),
    );
    for (const [date, marks] of Object.entries(days)) {
      if (!lessonDates.has(date))
        throw new Error('A chamada exige uma aula cadastrada para esta turma na data informada.');
      if (
        Object.entries(marks).some(
          ([id, mark]) =>
            !group.alunoIds.includes(id) ||
            !isAttendance({ [classId]: { [date]: { [id]: mark } } }),
        )
      )
        throw new Error('A frequência contém alunos ou marcações inválidas.');
    }
    // Keep historical marks for students subsequently removed from the class.
    const updated = Object.fromEntries(
      Object.entries(days).map(([date, marks]) => [date, { ...previous[date], ...marks }]),
    );
    this.storage.write(storageKeys.attendance, {
      ...this.all(),
      [classId]: { ...previous, ...updated },
    });
  }
}
