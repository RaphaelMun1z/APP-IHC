import { Action } from '../../shared/ui/action';
import { contextParam, returnTo } from '../../core/navigation/context';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ClassesStore } from '../classes/classes.store';
import { LessonsStore } from './lessons.store';
import type { LessonType } from '../../domain/models';
import { lessonTypes } from '../../domain/models';
import { classMeetings, lessonDateIssue } from '../../domain/academic-records';
import type { UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { Feedback } from '../../shared/ui/feedback';
import { errorMessage } from '../../shared/utils/errors';
import { toggleValue } from '../../shared/utils/collections';
import { isDate, localDate, weekdays } from '../../shared/utils/dates';
import { safeReturn } from '../../core/navigation/return-url';
import { restoreOnReload } from '../../core/navigation/form-draft';
import { FieldError } from '../../shared/ui/field-error';
import { RequestState } from '../../core/api/request-state';

@Component({
  selector: 'app-lesson-editor',
  imports: [Action, ReactiveFormsModule, RouterLink, Feedback, FieldError],
  templateUrl: './lesson-editor.html',
  styleUrl: './lesson-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LessonEditor implements UnsavedChanges {
  readonly classes = inject(ClassesStore);
  private readonly lessons = inject(LessonsStore);
  readonly requests = inject(RequestState);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly requestedDate = this.route.snapshot.queryParamMap.get('data');
  private readonly initialId = contextParam(this.route.snapshot, 'id');
  private readonly existing = this.lessons.get(this.initialId ?? '');
  readonly fixedClass = this.route.snapshot.pathFromRoot.some((node) => node.paramMap.has('turma'));
  readonly contextClass = contextParam(this.route.snapshot, 'turma');
  readonly implicitClass = !!this.contextClass;
  readonly availableClasses = computed(() =>
    this.classes.active().filter(({ id }) => this.classes.canTeach(id)),
  );
  readonly back = returnTo(
    this.route.snapshot,
    this.contextClass ? `/turmas/${this.contextClass}/aulas` : '/turmas',
  );
  readonly recordId = signal(this.existing?.id);
  readonly unavailable =
    (!!this.initialId &&
      (!this.existing ||
        !this.classes.get(this.existing.turmaId)?.ativa ||
        !this.classes.canTeach(this.existing.turmaId) ||
        (!!this.contextClass && this.contextClass !== this.existing.turmaId))) ||
    (!!this.contextClass &&
      (!this.classes.get(this.contextClass)?.ativa || !this.classes.canTeach(this.contextClass)));
  readonly form = inject(FormBuilder).nonNullable.group({
    turmaId: [
      this.existing?.turmaId ??
        contextParam(this.route.snapshot, 'turma') ??
        this.availableClasses()[0]?.id ??
        '',
      Validators.required,
    ],
    data: [
      this.existing?.data ??
        (this.requestedDate && isDate(this.requestedDate) ? this.requestedDate : localDate()),
      Validators.required,
    ],
    cursoId: [this.existing?.cursoId ?? '', Validators.required],
    moduloId: [this.existing?.moduloId ?? '', Validators.required],
    tipo: [this.existing?.tipo ?? ('regular' as LessonType), Validators.required],
    licoes: [this.existing?.licoes ?? ([] as readonly string[])],
    notas: [this.existing?.notas ?? '', Validators.maxLength(600)],
  });
  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  private readonly group = computed(() => this.classes.get(this.value().turmaId ?? ''));
  readonly meetingDays = computed(() => {
    const group = this.group();
    return group
      ? classMeetings(group)
          .map(({ dia }) => weekdays[dia])
          .join(', ')
      : '';
  });
  readonly dateError = computed(() => {
    const date = this.value().data;
    return date ? lessonDateIssue(this.group(), date, this.existing) : null;
  });
  readonly modules = computed(() => this.classes.course(this.value().cursoId ?? '')?.modulos ?? []);
  readonly availableLessons = computed(
    () =>
      this.classes.module(this.value().cursoId ?? '', this.value().moduloId ?? '')?.licoes ?? [],
  );
  readonly selectedLessons = computed(() => this.value().licoes ?? []);
  readonly types = Object.entries(lessonTypes).map(([value, label]) => ({ value, label }));
  readonly steps = [
    { title: 'Informações da aula' },
    { title: 'Lições' },
    { title: 'Observações' },
  ];
  readonly step = signal(0);
  readonly furthestStep = signal(0);
  readonly message = signal('');
  readonly isError = signal(false);
  readonly saved = signal(false);
  constructor() {
    if (!this.existing) this.selectClass();
    const draft = restoreOnReload(() =>
      this.form.dirty
        ? {
            values: this.form.getRawValue(),
            step: this.step(),
            furthest: this.furthestStep(),
          }
        : null,
    );
    if (draft) {
      this.form.patchValue(draft.values);
      this.form.markAsDirty();
      this.step.set(draft.step);
      this.furthestStep.set(draft.furthest);
    }
    if (this.implicitClass && !this.existing) {
      const group = this.classes.get(this.contextClass!);
      const { turmaId, cursoId, moduloId } = this.form.getRawValue();
      if (
        group &&
        (turmaId !== group.id || cursoId !== group.cursoId || moduloId !== group.moduloId)
      ) {
        this.form.controls.turmaId.setValue(group.id);
        this.selectClass();
        this.step.set(0);
        this.furthestStep.set(0);
      }
    }
  }
  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }
  selectClass(): void {
    const group = this.classes.get(this.form.controls.turmaId.value);
    this.form.patchValue({
      cursoId: group?.cursoId ?? '',
      moduloId: group?.moduloId ?? '',
      licoes: [],
    });
    this.saved.set(false);
  }
  selectCourse(): void {
    this.form.patchValue({ moduloId: '', licoes: [] });
  }
  selectModule(): void {
    this.form.controls.licoes.setValue([]);
  }
  toggleLesson(lesson: string): void {
    this.form.controls.licoes.setValue(toggleValue(this.form.controls.licoes.value, lesson));
    this.form.markAsDirty();
  }
  goToStep(index: number): void {
    if (index >= 0 && index <= this.furthestStep()) {
      while (this.step() < index) {
        const current = this.step();
        this.next();
        if (this.step() === current) return;
      }
      if (index < this.step()) this.step.set(index);
      this.message.set('');
    }
  }
  next(): void {
    const values = this.form.getRawValue();
    if (this.step() === 0) {
      this.form.controls.turmaId.markAsTouched();
      this.form.controls.cursoId.markAsTouched();
      this.form.controls.moduloId.markAsTouched();
      this.form.controls.tipo.markAsTouched();
      this.form.controls.data.markAsTouched();
      if (
        !values.turmaId ||
        !values.cursoId ||
        !values.moduloId ||
        !values.tipo ||
        !values.data ||
        this.dateError()
      ) {
        this.isError.set(true);
        this.message.set(
          this.implicitClass && (!values.cursoId || !values.moduloId)
            ? 'Confira o curso e o módulo vinculados a esta aula.'
            : 'Confira os campos da aula.',
        );
        return;
      }
    }
    if (this.step() === 1 && !values.licoes.length) {
      this.isError.set(true);
      this.message.set('Selecione pelo menos uma lição.');
      return;
    }
    this.message.set('');
    this.step.update((step) => Math.min(2, step + 1));
    this.furthestStep.update((furthest) => Math.max(furthest, this.step()));
  }
  async saveChanges(navigateAfterSave = false): Promise<boolean> {
    if (this.requests.saving()) return false;
    this.message.set('');
    const dateError = this.dateError();
    if (this.form.invalid || dateError) {
      this.form.markAllAsTouched();
      this.isError.set(true);
      this.message.set('Confira os campos obrigatórios e o limite de 600 caracteres.');
      this.step.set(this.form.controls.notas.invalid && !dateError ? 2 : 0);
      return false;
    }
    const values = this.form.getRawValue();
    if (!values.licoes.length) {
      this.isError.set(true);
      this.message.set('Selecione pelo menos uma lição.');
      this.furthestStep.update((step) => Math.max(step, 1));
      this.step.set(1);
      return false;
    }
    try {
      const saved = await this.lessons.save({ ...values, id: this.recordId() });
      this.recordId.set(saved.id);
      this.form.markAsPristine();
      this.isError.set(false);
      this.saved.set(true);
      this.message.set('Aula salva. O registro já está disponível na auditoria.');
      if (navigateAfterSave) {
        void this.router.navigate(['/turmas', saved.turmaId, 'registros', saved.id], {
          queryParams: { retorno: this.recordReturn() },
        });
      }
      return true;
    } catch (error: unknown) {
      this.isError.set(true);
      this.message.set(errorMessage(error));
      return false;
    }
  }
  private recordReturn(): string {
    const target = this.router.parseUrl(this.back);
    const segments = target.root.children['primary']?.segments.map((segment) => segment.path);
    const origin = target.queryParamMap.get('retorno');
    return segments?.[0] === 'turmas' && segments[2] === 'registros' && origin
      ? safeReturn(origin)
      : this.back;
  }
  readonly backLink = inject(Router).parseUrl(this.back);
}
