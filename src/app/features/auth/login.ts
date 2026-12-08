import { FieldError } from '../../shared/ui/field-error';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { safeReturn } from '../../core/navigation/return-url';
import { Feedback } from '../../shared/ui/feedback';
import { Modal } from '../../shared/ui/modal';
import { errorMessage } from '../../shared/utils/errors';

@Component({
  selector: 'app-login',
  imports: [FieldError, ReactiveFormsModule, Feedback, Modal],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly submitting = signal(false);
  readonly checkingSession = input(false);
  readonly busy = computed(() => this.checkingSession() || this.submitting());
  readonly loadingMessage = computed(() => {
    if (this.checkingSession()) return 'Verificando sessão…';
    return '';
  });
  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });
  readonly message = signal(this.auth.error());
  readonly showRequiredErrors = signal(false);
  readonly help = signal<'forgot' | 'ufu' | null>(null);

  async submit(): Promise<void> {
    if (this.busy()) return;
    this.message.set('');
    this.showRequiredErrors.set(this.form.invalid);
    if (this.form.invalid) {
      this.message.set('Preencha os campos obrigatórios para entrar.');
      return;
    }

    this.submitting.set(true);
    try {
      const { username, password } = this.form.getRawValue();
      await this.auth.login(username, password);
      this.form.controls.password.reset();
      await this.router.navigateByUrl(safeReturn(this.route.snapshot.queryParamMap.get('retorno')));
    } catch (error: unknown) {
      this.message.set(errorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}
