import { Injectable, computed, signal } from '@angular/core';
import type {
  AssessmentData,
  AttendanceData,
  Catalog,
  Lesson,
  SchoolClass,
  Student,
  UnlinkedAssessment,
} from '../domain/models';

export interface AcademicSnapshot {
  readonly classes: readonly SchoolClass[];
  readonly students: readonly Student[];
  readonly pins: readonly string[];
  readonly catalog: Catalog;
  readonly lessons: readonly Lesson[];
  readonly attendance: AttendanceData;
  readonly assessments: AssessmentData;
  readonly unlinked: readonly UnlinkedAssessment[];
  readonly migrationMessage: string;
}

const emptySnapshot: AcademicSnapshot = {
  classes: [],
  students: [],
  pins: [],
  catalog: { cursos: [], professores: [], criterios: [] },
  lessons: [],
  attendance: {},
  assessments: {},
  unlinked: [],
  migrationMessage: '',
};

@Injectable({ providedIn: 'root' })
export class AcademicState {
  private readonly snapshot = signal<AcademicSnapshot | null>(null);
  readonly ready = computed(() => this.snapshot() !== null);
  readonly error = signal('');
  readonly classes = computed(() => (this.snapshot() ?? emptySnapshot).classes);
  readonly students = computed(() => (this.snapshot() ?? emptySnapshot).students);
  readonly pins = computed(() => (this.snapshot() ?? emptySnapshot).pins);
  readonly catalog = computed(() => (this.snapshot() ?? emptySnapshot).catalog);
  readonly lessons = computed(() => (this.snapshot() ?? emptySnapshot).lessons);
  readonly attendance = computed(() => (this.snapshot() ?? emptySnapshot).attendance);
  readonly assessments = computed(() => (this.snapshot() ?? emptySnapshot).assessments);
  readonly unlinked = computed(() => (this.snapshot() ?? emptySnapshot).unlinked);
  readonly migrationMessage = computed(() => (this.snapshot() ?? emptySnapshot).migrationMessage);

  load(snapshot: AcademicSnapshot): void {
    this.snapshot.set(snapshot);
  }

  update(change: (snapshot: AcademicSnapshot) => Partial<AcademicSnapshot>): void {
    this.snapshot.update((current) => (current ? { ...current, ...change(current) } : null));
  }

  reset(): void {
    this.snapshot.set(null);
    this.error.set('');
  }
}
