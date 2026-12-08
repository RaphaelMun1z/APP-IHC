import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CatalogStore } from '../../academic/catalog.store';
import { RequestState } from '../../core/api/request-state';
import type { UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { confirmUnsavedChanges } from '../../core/navigation/unsaved-changes';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog.service';
import { restoreOnReload } from '../../core/navigation/form-draft';
import { Action } from '../../shared/ui/action';
import { Feedback } from '../../shared/ui/feedback';
import { errorMessage } from '../../shared/utils/errors';
import { requiredText } from '../../shared/utils/form-validators';
import { nextLessonNumber, nextModuleNumber } from './catalog-order';
import type { CourseModule } from '../../domain/models';

@Component({
  selector: 'app-course-wizard',
  imports: [Action, Feedback, ReactiveFormsModule, RouterLink],
  templateUrl: './course-wizard.html',
  styleUrl: './course-wizard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseWizard implements UnsavedChanges {
  private readonly store = inject(CatalogStore);
  private readonly router = inject(Router);
  private readonly builder = inject(FormBuilder);
  private readonly confirm = inject(ConfirmDialogService);
  readonly requests = inject(RequestState);
  readonly step = signal(0);
  readonly courseId = signal('');
  readonly moduleId = signal('');
  readonly message = signal('');
  readonly error = signal(false);
  readonly steps = ['Dados do curso', 'Módulos', 'Lições'];
  readonly areas = computed(() =>
    [
      ...new Set([
        'Tecnologia',
        'Gestão',
        'Educação',
        'Saúde',
        'Ciências humanas',
        'Ciências exatas',
        ...this.store
          .catalog()
          .cursos.map((course) => course.area?.trim())
          .filter((area): area is string => !!area),
      ]),
    ].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  );
  readonly course = computed(() =>
    this.store.catalog().cursos.find((course) => course.id === this.courseId()),
  );
  readonly modules = computed(() => this.course()?.modulos ?? []);
  readonly courseForm = this.builder.nonNullable.group({
    nome: ['', requiredText(150)],
    area: ['', Validators.required],
    horas: [
      null as number | null,
      [Validators.required, Validators.min(1), Validators.pattern(/^[0-9]+$/)],
    ],
  });
  readonly moduleForm = this.builder.nonNullable.group({
    nome: ['', requiredText(150)],
  });
  readonly lessonForm = this.builder.nonNullable.group({
    modulo: ['', Validators.required],
    titulo: ['', requiredText(150)],
  });
  readonly selectedModule = computed(() =>
    this.modules().find((module) => module.id === this.moduleId()),
  );

  constructor() {
    const draft = restoreOnReload(() =>
      this.courseId() || this.hasUnsavedChanges()
        ? {
            courseId: this.courseId(),
            step: this.step(),
            course: this.courseForm.getRawValue(),
            module: this.moduleForm.getRawValue(),
            lesson: this.lessonForm.getRawValue(),
            moduleId: this.moduleId(),
            courseDirty: this.courseForm.dirty,
            moduleDirty: this.moduleForm.dirty,
            lessonDirty: this.lessonForm.dirty,
          }
        : null,
    );
    if (draft) {
      this.courseId.set(draft.courseId);
      this.step.set(draft.step);
      this.moduleId.set(draft.moduleId);
      this.courseForm.reset(draft.course);
      this.moduleForm.reset(draft.module);
      this.lessonForm.reset(draft.lesson);
      if (draft.courseDirty) this.courseForm.markAsDirty();
      if (draft.moduleDirty) this.moduleForm.markAsDirty();
      if (draft.lessonDirty) this.lessonForm.markAsDirty();
    }
  }

  hasUnsavedChanges(): boolean {
    return (
      (!this.courseId() && this.courseForm.dirty) || this.moduleForm.dirty || this.lessonForm.dirty
    );
  }
  async saveChanges(): Promise<boolean> {
    if (this.step() === 0) return this.saveCourse();
    if (this.step() === 1) return this.saveModule();
    return this.saveLesson();
  }
  async saveCourse(): Promise<boolean> {
    if (this.requests.saving()) return false;
    this.courseForm.markAllAsTouched();
    if (this.courseForm.invalid) {
      this.fail('Confira os dados obrigatórios do curso.');
      return false;
    }
    const { nome, area, horas } = this.courseForm.getRawValue();
    const ids = new Set(this.store.catalog().cursos.map((course) => course.id));
    try {
      await this.store.register({
        tipo: 'curso',
        nome: nome.trim(),
        area,
        cargaHorariaTotal: horas!,
      });
      const created = this.store.catalog().cursos.find((course) => !ids.has(course.id));
      if (!created) {
        this.fail('Curso salvo. Atualize a lista para consultá-lo.');
        return false;
      }
      this.courseId.set(created.id);
      this.courseForm.markAsPristine();
      this.message.set('Curso salvo.');
      this.error.set(false);
      this.step.set(1);
      return true;
    } catch (error: unknown) {
      this.fail(errorMessage(error));
      return false;
    }
  }
  async saveModule(): Promise<boolean> {
    if (this.requests.saving()) return false;
    this.moduleForm.markAllAsTouched();
    if (this.moduleForm.invalid) {
      this.fail('Confira os dados obrigatórios do módulo.');
      return false;
    }
    const { nome } = this.moduleForm.getRawValue();
    const ids = new Set(this.modules().map((module) => module.id));
    try {
      await this.store.register({
        tipo: 'modulo',
        cursoId: this.courseId(),
        nome: nome.trim(),
        numero: nextModuleNumber(this.course()),
      });
      const created = this.modules().find((module) => !ids.has(module.id));
      if (created) {
        this.moduleId.set(created.id);
        this.lessonForm.controls.modulo.setValue(created.id);
      }
      this.moduleForm.reset();
      this.error.set(false);
      this.message.set('Módulo cadastrado.');
      return true;
    } catch (error: unknown) {
      this.fail(errorMessage(error));
      return false;
    }
  }
  async removeModule(module: CourseModule): Promise<void> {
    if (this.requests.saving()) return;
    const confirmed = await this.confirm.confirm({
      title: 'Excluir módulo',
      description: module.licoes.length
        ? `Excluir o módulo “${module.nome}” e suas lições? Esta ação não pode ser desfeita.`
        : `Excluir o módulo “${module.nome}”? Esta ação não pode ser desfeita.`,
      cancelLabel: 'Cancelar',
      confirmLabel: 'Excluir módulo',
      confirmIcon: 'delete',
      destructive: true,
    });
    if (!confirmed || this.requests.saving()) return;
    try {
      await this.store.deleteModule(this.courseId(), module.id);
      if (this.moduleId() === module.id) {
        const remainingId = this.modules()[0]?.id ?? '';
        this.moduleId.set(remainingId);
        this.lessonForm.controls.modulo.setValue(remainingId);
      }
      this.error.set(false);
      this.message.set('Módulo excluído.');
    } catch (error: unknown) {
      this.fail(errorMessage(error));
    }
  }
  async saveLesson(): Promise<boolean> {
    if (this.requests.saving()) return false;
    this.lessonForm.markAllAsTouched();
    if (this.lessonForm.invalid) {
      this.fail('Confira os dados obrigatórios da lição.');
      return false;
    }
    const { modulo, titulo } = this.lessonForm.getRawValue();
    try {
      await this.store.register({
        tipo: 'licao',
        cursoId: this.courseId(),
        moduloId: modulo,
        titulo: titulo.trim(),
        numero: nextLessonNumber(this.modules().find((item) => item.id === modulo)),
      });
      this.lessonForm.reset({ modulo, titulo: '' });
      this.error.set(false);
      this.message.set('Lição cadastrada.');
      return true;
    } catch (error: unknown) {
      this.fail(errorMessage(error));
      return false;
    }
  }
  async removeLesson(title: string): Promise<void> {
    const module = this.selectedModule();
    if (!module || this.requests.saving()) return;
    const confirmed = await this.confirm.confirm({
      title: 'Excluir lição',
      description: `Excluir a lição “${title}”? Esta ação não pode ser desfeita.`,
      cancelLabel: 'Cancelar',
      confirmLabel: 'Excluir lição',
      confirmIcon: 'delete',
      destructive: true,
    });
    if (!confirmed || this.requests.saving()) return;
    try {
      await this.store.deleteLesson(this.courseId(), module.id, title);
      this.error.set(false);
      this.message.set('Lição excluída.');
    } catch (error: unknown) {
      this.fail(errorMessage(error));
    }
  }
  async goToStep(step: number): Promise<void> {
    if (!this.courseId() || this.requests.saving()) return;
    if (!(await confirmUnsavedChanges(this, this.confirm))) return;
    if (this.step() === 1) this.moduleForm.reset();
    if (this.step() === 2) this.lessonForm.reset({ modulo: this.moduleId(), titulo: '' });
    this.message.set('');
    this.step.set(step);
  }
  finish(): void {
    void this.router.navigate(['/coordenacao/cursos']);
  }
  private fail(message: string): void {
    this.error.set(true);
    this.message.set(message);
  }
}
