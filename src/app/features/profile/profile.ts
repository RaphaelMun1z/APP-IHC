import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import type { ElementRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CatalogStore } from '../../academic/catalog.store';
import {
  ApiFailure,
  teacherProfileEmailPattern,
  teacherProfileFieldMaxLength,
} from '../../core/api/contracts';
import { RequestState } from '../../core/api/request-state';
import { confirmUnsavedChanges } from '../../core/navigation/unsaved-changes';
import type { UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { Action } from '../../shared/ui/action';
import { Feedback } from '../../shared/ui/feedback';
import { FieldError } from '../../shared/ui/field-error';
import { InputMask } from '../../shared/ui/input-mask';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog.service';
import { errorMessage } from '../../shared/utils/errors';
import { requiredText } from '../../shared/utils/form-validators';

@Component({
  selector: 'app-profile',
  imports: [Action, Feedback, FieldError, InputMask, ReactiveFormsModule, RouterLink],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Profile implements UnsavedChanges {
  readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly editButton = viewChild<ElementRef<HTMLButtonElement>>('editButton');
  private readonly editField = viewChild<ElementRef<HTMLInputElement>>('editField');
  private readonly catalog = inject(CatalogStore).catalog;
  readonly saving = inject(RequestState).saving.asReadonly();
  readonly role = computed(() =>
    this.auth.user()?.perfil === 'coordenacao' ? 'Coordenação pedagógica' : 'Professor',
  );
  readonly teacher = computed(() =>
    this.catalog().professores.find(({ id }) => id === this.auth.user()?.id),
  );
  readonly isProfessor = computed(() => this.auth.user()?.perfil === 'professor');
  readonly canEdit = computed(() => this.isProfessor() && !!this.teacher());
  readonly person = computed(
    () =>
      this.teacher() ?? this.catalog().coordenadores?.find(({ id }) => id === this.auth.user()?.id),
  );
  readonly initials = computed(() =>
    (this.auth.user()?.nome ?? '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((name) => name[0])
      .join(''),
  );
  readonly editing = signal(false);
  readonly feedback = signal<{ message: string; error: boolean } | null>(null);
  readonly maxLength = teacherProfileFieldMaxLength;
  readonly form = inject(FormBuilder).nonNullable.group({
    nome: ['', requiredText(this.maxLength)],
    email: [
      '',
      [Validators.pattern(teacherProfileEmailPattern), Validators.maxLength(this.maxLength)],
    ],
    telefone: ['', Validators.maxLength(this.maxLength)],
  });
  readonly fields = [
    { name: 'nome', label: 'Nome', type: 'text', autocomplete: 'name' },
    { name: 'email', label: 'E-mail', type: 'email', autocomplete: 'email' },
    { name: 'telefone', label: 'Telefone', type: 'tel', autocomplete: 'tel' },
  ] as const;

  edit(): void {
    const teacher = this.teacher();
    if (!this.isProfessor() || !teacher) return;

    this.form.reset({
      nome: teacher.nome,
      email: teacher.email ?? '',
      telefone: teacher.telefone ?? '',
    });
    this.feedback.set(null);
    this.editing.set(true);
    afterNextRender(() => this.editField()?.nativeElement.focus(), { injector: this.injector });
  }

  async cancelEdit(): Promise<void> {
    if (this.saving() || !(await confirmUnsavedChanges(this, this.confirm))) return;
    this.feedback.set(null);
    this.closeEditor();
  }

  hasUnsavedChanges(): boolean {
    return this.editing() && this.form.dirty;
  }

  async saveChanges(): Promise<boolean> {
    if (!this.editing() || !this.canEdit() || this.saving()) return false;

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.feedback.set({ message: 'Confira os campos indicados antes de salvar.', error: true });
      return false;
    }

    this.feedback.set(null);
    try {
      const { nome, email, telefone } = this.form.getRawValue();
      await this.auth.updateProfile({
        nome: nome.trim(),
        email: email.trim(),
        telefone: telefone.trim(),
      });
      this.form.markAsPristine();
      this.feedback.set({ message: 'Perfil atualizado.', error: false });
      this.closeEditor();
      return true;
    } catch (error: unknown) {
      const message =
        error instanceof ApiFailure && error.status === 409
          ? 'Este e-mail já está em uso.'
          : errorMessage(error);
      this.feedback.set({ message, error: true });
      return false;
    }
  }

  private closeEditor(): void {
    this.editing.set(false);
    afterNextRender(() => this.editButton()?.nativeElement.focus(), { injector: this.injector });
  }
}
