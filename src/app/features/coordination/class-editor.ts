import { requiredText } from '../../shared/utils/form-validators';
import { Action } from '../../shared/ui/action';
import { contextParam, returnTo } from '../../core/navigation/context';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ClassesStore } from '../classes/classes.store';
import { AuthService } from '../../core/auth/auth.service';
import type { UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { Feedback } from '../../shared/ui/feedback';
import { MultiSelect } from '../../shared/ui/multi-select';
import { errorMessage } from '../../shared/utils/errors';
import { weekdays } from '../../shared/utils/dates';
import { classMeetings, validMeetingTime } from '../../domain/academic-records';
import type { ClassMeeting } from '../../domain/models';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog.service';
import { restoreOnReload } from '../../core/navigation/form-draft';
import { FieldError } from '../../shared/ui/field-error';
import { RequestState } from '../../core/api/request-state';
@Component({
  selector: 'app-class-editor',
  imports: [Action, ReactiveFormsModule, RouterLink, Feedback, FieldError, MultiSelect],
  templateUrl: './class-editor.html',
  styleUrl: './class-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassEditor implements UnsavedChanges {
  readonly classes = inject(ClassesStore);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmDialogService);
  readonly requests = inject(RequestState);
  private readonly router = inject(Router);
  private readonly classId = contextParam(inject(ActivatedRoute).snapshot, 'turma');
  readonly back = returnTo(
    inject(ActivatedRoute).snapshot,
    this.classId ? `/turmas/${this.classId}/visao-geral` : '/turmas',
  );
  readonly existing = this.classId ? this.classes.get(this.classId) : undefined;
  readonly pickProfessor = this.auth.user()?.perfil === 'coordenacao' && !this.existing;
  readonly unavailable = !!this.classId && !this.existing;
  readonly steps = [{ title: 'Dados da turma' }, { title: 'Horários' }, { title: 'Alunos' }];
  readonly ageOptions = [
    '0 a 5 anos',
    '6 a 10 anos',
    '11 a 14 anos',
    '15 a 17 anos',
    'Adultos',
    'Todas as idades',
  ];
  readonly modalityOptions = ['Presencial', 'Online', 'Híbrida'];
  readonly customAge = signal(
    !!this.existing?.faixaEtaria && !this.ageOptions.includes(this.existing.faixaEtaria),
  );
  readonly customModality = signal(
    !!this.existing?.modalidade && !this.modalityOptions.includes(this.existing.modalidade),
  );
  readonly step = signal(0);
  readonly furthestStep = signal(0);
  readonly form = inject(FormBuilder).nonNullable.group({
    nome: [this.existing?.nome ?? '', requiredText(60)],
    cursoId: [this.existing?.cursoId ?? '', Validators.required],
    moduloId: [this.existing?.moduloId ?? '', Validators.required],
    professorId: [
      this.existing?.professorId ?? (this.pickProfessor ? '' : (this.auth.user()?.id ?? '')),
      Validators.required,
    ],
    faixaEtaria: [this.existing?.faixaEtaria ?? '', requiredText(100)],
    modalidade: [this.existing?.modalidade ?? '', requiredText(100)],
    ativa: this.existing?.ativa ?? true,
  });
  readonly meetings = signal<ClassMeeting[]>(this.existing ? classMeetings(this.existing) : []);
  readonly selectedDays = computed(() => this.meetings().map(({ dia }) => dia));
  readonly validSchedule = computed(
    () => this.meetings().length > 0 && this.meetings().every(validMeetingTime),
  );
  readonly students = signal<readonly string[]>(this.existing?.alunoIds ?? []);
  readonly studentOptions = computed(() =>
    this.classes.students.map(({ id, nome }) => ({ id, label: nome })),
  );
  private readonly selectionDirty = signal(false);
  readonly weekdays = weekdays;
  readonly message = signal('');
  constructor() {
    const draft = restoreOnReload(() =>
      this.hasUnsavedChanges()
        ? {
            values: this.form.getRawValue(),
            meetings: this.meetings(),
            students: this.students(),
            step: this.step(),
            furthest: this.furthestStep(),
            customAge: this.customAge(),
            customModality: this.customModality(),
          }
        : null,
    );
    if (draft) {
      this.form.patchValue(draft.values);
      this.customAge.set(
        draft.customAge ??
          (!!draft.values.faixaEtaria && !this.ageOptions.includes(draft.values.faixaEtaria)),
      );
      this.customModality.set(
        draft.customModality ??
          (!!draft.values.modalidade && !this.modalityOptions.includes(draft.values.modalidade)),
      );
      this.form.markAsDirty();
      this.meetings.set(draft.meetings);
      this.students.set(draft.students);
      this.selectionDirty.set(true);
      this.step.set(draft.step);
      this.furthestStep.set(draft.furthest);
    }
  }
  modules() {
    return this.classes.course(this.form.controls.cursoId.value)?.modulos ?? [];
  }
  hasUnsavedChanges(): boolean {
    return this.form.dirty || this.selectionDirty();
  }
  selectCourse(): void {
    this.form.controls.moduloId.setValue('');
  }
  selectCategory(field: 'faixaEtaria' | 'modalidade', value: string): void {
    const custom = value === '__other__';
    (field === 'faixaEtaria' ? this.customAge : this.customModality).set(custom);
    const control = this.form.controls[field];
    control.setValue(custom ? '' : value);
    control.markAsDirty();
    control.markAsTouched();
  }
  toggleDay(day: number): void {
    this.meetings.update((meetings) =>
      this.selectedDays().includes(day)
        ? meetings.filter(({ dia }) => dia !== day)
        : [...meetings, { dia: day, inicio: '08:00', fim: '08:50' }].sort((a, b) => a.dia - b.dia),
    );
    this.selectionDirty.set(true);
  }
  setTime(day: number, field: 'inicio' | 'fim', value: string): void {
    this.meetings.update((meetings) =>
      meetings.map((meeting) => (meeting.dia === day ? { ...meeting, [field]: value } : meeting)),
    );
    this.selectionDirty.set(true);
  }
  setStudents(ids: readonly string[]): void {
    this.students.set(ids);
    this.selectionDirty.set(true);
    this.message.set('');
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
    if (this.step() === 0) {
      const controls = [
        this.form.controls.nome,
        this.form.controls.cursoId,
        this.form.controls.moduloId,
        this.form.controls.professorId,
        this.form.controls.faixaEtaria,
        this.form.controls.modalidade,
      ];
      controls.forEach((control) => control.markAsTouched());
      if (controls.some((control) => control.invalid)) {
        this.message.set('Preencha os dados obrigatórios da turma antes de continuar.');
        return;
      }
    }
    if (this.step() === 1 && !this.validSchedule()) {
      this.message.set('Selecione um dia e informe um intervalo válido em cada dia de aula.');
      return;
    }
    this.message.set('');
    this.step.update((current) => Math.min(this.steps.length - 1, current + 1));
    this.furthestStep.update((furthest) => Math.max(furthest, this.step()));
  }
  async saveChanges(navigateAfterSave = false, signal?: AbortSignal): Promise<boolean> {
    if (this.requests.saving()) return false;
    this.message.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.message.set('Preencha os dados obrigatórios da turma.');
      this.step.set(0);
      return false;
    }
    if (!this.validSchedule()) {
      this.message.set('Selecione um dia e informe um intervalo válido em cada dia de aula.');
      this.furthestStep.update((step) => Math.max(step, 1));
      this.step.set(1);
      return false;
    }
    if (!this.students().length) {
      this.message.set('Selecione pelo menos um aluno.');
      this.furthestStep.set(2);
      this.step.set(2);
      return false;
    }
    try {
      if (
        this.existing?.ativa &&
        !this.form.controls.ativa.value &&
        !(await this.confirm.confirm(
          {
            title: 'Arquivar esta turma?',
            description: `A turma ${this.existing.nome} ficará indisponível para novos lançamentos. Os registros anteriores continuarão disponíveis para consulta.`,
            cancelLabel: 'Continuar editando',
            confirmLabel: 'Arquivar turma',
            confirmIcon: 'archive',
          },
          signal,
        ))
      )
        return false;
      if (signal?.aborted) return false;
      const saved = await this.classes.save({
        ...this.form.getRawValue(),
        id: this.existing?.id ?? '',
        dias: this.selectedDays(),
        horarios: this.meetings(),
        inicio: this.meetings()[0].inicio,
        fim: this.meetings()[0].fim,
        alunoIds: this.students(),
      });
      this.form.markAsPristine();
      this.selectionDirty.set(false);
      if (navigateAfterSave) {
        void this.router.navigateByUrl(
          this.existing ? this.back : `/turmas/${saved.id}/visao-geral?retorno=%2Fturmas`,
        );
      }
      return true;
    } catch (error: unknown) {
      this.message.set(errorMessage(error));
      return false;
    }
  }
  readonly backLink = inject(Router).parseUrl(this.back);
}
