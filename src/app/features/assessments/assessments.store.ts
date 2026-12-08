import { Injectable, computed, inject } from '@angular/core';
import { tap } from 'rxjs';
import { AcademicState } from '../../academic/academic-state';
import { RequestState } from '../../core/api/request-state';
import type {
  Assessment,
  AssessmentData,
  AssessmentMark,
  StudentAssessment,
} from '../../domain/models';
import { ClassesStore } from '../classes/classes.store';
import { LessonsStore } from '../lessons/lessons.store';
import { AssessmentsApi } from './assessments.api';
export function nextAssessment(mark: AssessmentMark): AssessmentMark {
  return mark === null ? 'ok' : mark === 'ok' ? 'nao-ok' : null;
}

function classDateKey(classId: string, date: string): string {
  return `${classId}/${date}`;
}

@Injectable({ providedIn: 'root' })
export class AssessmentsStore {
  private readonly state = inject(AcademicState);
  private readonly classes = inject(ClassesStore);
  private readonly lessons = inject(LessonsStore);
  private readonly api = inject(AssessmentsApi);
  private readonly requests = inject(RequestState);
  private readonly legacyByDate = computed(
    () =>
      new Map(this.state.unlinked().map((item) => [classDateKey(item.classId, item.date), item])),
  );
  private readonly lessonDates = computed(
    () =>
      new Set(this.lessons.records().map((lesson) => classDateKey(lesson.turmaId, lesson.data))),
  );
  readonly records = computed<AssessmentData>(() => {
    const records: Record<string, Assessment> = {};
    const saved = this.state.assessments();
    for (const lesson of this.lessons.records()) {
      const legacy = this.legacyByDate().get(classDateKey(lesson.turmaId, lesson.data));
      const value =
        saved[lesson.id] ?? (legacy ? { ...legacy.assessment, lessonId: lesson.id } : undefined);
      if (value) records[lesson.id] = value;
    }
    return records;
  });
  readonly unlinkedLegacy = computed(() =>
    this.state
      .unlinked()
      .filter(
        (item) =>
          this.classes.get(item.classId) &&
          !this.lessonDates().has(classDateKey(item.classId, item.date)),
      ),
  );
  get criteria() {
    return this.state.catalog().criterios;
  }
  readonly migrationMessage = this.state.migrationMessage;
  roster(lessonId: string): readonly StudentAssessment[] {
    const lesson = this.lessons.get(lessonId);
    if (!lesson) return [];
    const saved = this.records()[lessonId]?.alunos ?? [];
    const previous = new Map(saved.map((student) => [student.id, student.avaliacoes]));
    return this.classes.roster(lesson.turmaId).map((student) => ({
      id: student.id,
      nome: student.nome,
      avaliacoes: Object.fromEntries(
        this.criteria.map((criterion) => [
          criterion.id,
          previous.get(student.id)?.[criterion.id] ?? null,
        ]),
      ),
    }));
  }
  async save(lessonId: string, values: readonly StudentAssessment[]): Promise<void> {
    await this.requests.mutate(
      this.api.save(lessonId, { alunos: values }).pipe(
        tap((saved) => {
          const lesson = this.lessons.get(saved.lessonId);
          this.state.update(({ assessments, unlinked }) => ({
            assessments: { ...assessments, [saved.lessonId]: saved },
            unlinked: unlinked.filter(
              (item) => item.classId !== lesson?.turmaId || item.date !== lesson?.data,
            ),
          }));
        }),
      ),
    );
  }
}
