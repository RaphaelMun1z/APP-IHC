import { Injectable, computed, inject } from '@angular/core';
import { tap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AcademicState } from '../../academic/academic-state';
import { RequestState } from '../../core/api/request-state';
import type { SchoolClass, Student } from '../../domain/models';
import { ClassesApi } from './classes.api';
import type { StudentRequest } from '../../core/api/contracts';
import { teaches } from '../../domain/academic-records';

@Injectable({ providedIn: 'root' })
export class ClassesStore {
  private readonly auth = inject(AuthService);
  private readonly state = inject(AcademicState);
  private readonly api = inject(ClassesApi);
  private readonly requests = inject(RequestState);
  readonly accessible = computed(() => (this.auth.user() ? this.state.classes() : []));
  private readonly byId = computed(
    () => new Map(this.accessible().map((group) => [group.id, group])),
  );
  readonly active = computed(() => this.accessible().filter((group) => group.ativa));
  readonly pinned = computed(() =>
    this.state.pins().flatMap((id) => {
      const group = this.get(id);
      return group ? [group] : [];
    }),
  );
  get students() {
    return this.state.students();
  }
  get courses() {
    return this.state.catalog().cursos;
  }
  get teachers() {
    return this.state.catalog().professores;
  }
  get(id: string) {
    return this.byId().get(id);
  }
  canTeach(id: string): boolean {
    return teaches(this.get(id), this.auth.user());
  }
  roster(id: string) {
    const enrolled = new Set(this.get(id)?.alunoIds);
    return this.students.filter((student) => enrolled.has(student.id));
  }
  course(id: string) {
    return this.courses.find((course) => course.id === id);
  }
  module(courseId: string, moduleId: string) {
    return this.course(courseId)?.modulos.find((module) => module.id === moduleId);
  }
  isPinned(id: string): boolean {
    return this.state.pins().includes(id);
  }
  togglePinned(id: string) {
    return this.requests.mutate(
      this.api
        .pin(id, !this.isPinned(id))
        .pipe(tap((pins) => this.state.update(() => ({ pins: pins.turmaIds })))),
    );
  }
  private upsert(group: SchoolClass): void {
    this.state.update(({ classes }) => ({
      classes: [...classes.filter((item) => item.id !== group.id), group],
    }));
  }

  async addStudent(classId: string, input: StudentRequest): Promise<Student> {
    const result = await this.requests.mutate(
      this.api.addStudent(classId, input).pipe(
        tap(({ aluno, turma }) => {
          this.state.update(({ students, classes }) => ({
            students: [...students, aluno],
            classes: classes.map((group) => (group.id === turma.id ? turma : group)),
          }));
        }),
      ),
    );
    return result.aluno;
  }

  async updateStudent(classId: string, studentId: string, input: StudentRequest): Promise<void> {
    await this.requests.mutate(
      this.api.updateStudent(classId, studentId, input).pipe(
        tap((student) => {
          this.state.update(({ students }) => ({
            students: students.map((item) => (item.id === student.id ? student : item)),
          }));
        }),
      ),
    );
  }

  assignTeachers(id: string, professorIds: readonly string[]) {
    return this.requests.mutate(
      this.api.assignTeachers(id, professorIds).pipe(tap((group) => this.upsert(group))),
    );
  }
  async removeStudent(classId: string, studentId: string): Promise<void> {
    await this.requests.mutate(
      this.api.removeStudent(classId, studentId).pipe(
        tap((updated) => {
          this.state.update(({ classes }) => ({
            classes: classes.map((group) => (group.id === updated.id ? updated : group)),
          }));
        }),
      ),
    );
  }
  save(input: SchoolClass): Promise<SchoolClass> {
    const { id, ...body } = input;
    return this.requests.mutate(
      (id ? this.api.update(id, body) : this.api.create(body)).pipe(
        tap((group) => this.upsert(group)),
      ),
    );
  }
  async delete(ids: readonly string[]): Promise<void> {
    const removed = new Set(ids);
    await this.requests.mutate(
      this.api.delete(ids).pipe(
        tap(() =>
          this.state.update((current) => {
            const removedLessons = new Set(
              current.lessons.filter((lesson) => removed.has(lesson.turmaId)).map(({ id }) => id),
            );
            return {
              classes: current.classes.filter(({ id }) => !removed.has(id)),
              pins: current.pins.filter((id) => !removed.has(id)),
              lessons: current.lessons.filter(({ turmaId }) => !removed.has(turmaId)),
              attendance: Object.fromEntries(
                Object.entries(current.attendance).filter(([id]) => !removed.has(id)),
              ),
              assessments: Object.fromEntries(
                Object.entries(current.assessments).filter(([id]) => !removedLessons.has(id)),
              ),
              unlinked: current.unlinked.filter(({ classId }) => !removed.has(classId)),
            };
          }),
        ),
      ),
    );
  }
}
