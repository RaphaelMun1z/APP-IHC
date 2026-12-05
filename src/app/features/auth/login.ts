import { FieldError } from '../../shared/ui/field-error';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { safeReturn } from '../../core/auth/auth.guards';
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
  readonly form = inject(FormBuilder).nonNullable.group({
    username: [this.auth.rememberedUsername(), Validators.required],
    password: ['', Validators.required],
    remember: true,
  });
  readonly message = signal(this.auth.error());
  readonly showRequiredErrors = signal(false);
  readonly help = signal<{ title: string; description: string } | null>(null);
  rememberChanged(): void {
    if (!this.form.controls.remember.value) this.auth.forgetUsername();
  }
  showHelp(kind: 'forgot' | 'ufu'): void {
    const messages = {
      forgot: {
        title: 'Esqueceu a senha?',
        description:
          'A recuperação de senha ainda não está disponível.',
      },
      ufu: {
        title: 'Acessar com conta UFU',
        description:
          'O acesso com uma conta UFU ainda não está disponível. Entre com seu usuário e senha do IPB.',
      },
    };
    this.help.set(messages[kind]);
  }
  async submit(): Promise<void> {
    this.message.set('');
    this.showRequiredErrors.set(this.form.invalid);
    if (this.form.invalid) return;

    try {
      const { username, password, remember } = this.form.getRawValue();
      await this.auth.login(username, password, remember);
      this.form.controls.password.reset();
      void this.router.navigateByUrl(safeReturn(this.route.snapshot.queryParamMap.get('retorno')));
    } catch (error: unknown) {
      this.message.set(errorMessage(error));
    }
  }
}
