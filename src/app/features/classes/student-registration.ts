import { InputMask, type InputMaskType } from '../../shared/ui/input-mask';
import { FieldError } from '../../shared/ui/field-error';
import { requiredText } from '../../shared/utils/form-validators';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { contextParam, returnTo } from '../../core/navigation/context';
import type { UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { Action } from '../../shared/ui/action';
import { Feedback } from '../../shared/ui/feedback';
import { errorMessage } from '../../shared/utils/errors';
import { ClassesStore } from './classes.store';
import { studentFields } from '../../core/models/domain';
import type { StudentDetails } from '../../core/models/domain';
import { isDate, localDate } from '../../shared/utils/dates';
import { RequestState } from '../../core/api/request-state';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { restoreOnReload } from '../../core/navigation/form-draft';

@Component({
  selector: 'app-student-registration',
  imports: [InputMask, FieldError, Action, Feedback, ReactiveFormsModule, RouterLink],
  templateUrl: './student-registration.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentRegistration implements UnsavedChanges {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly classes = inject(ClassesStore);
  readonly requests = inject(RequestState);
  private readonly http = inject(HttpClient);
  readonly searchingCep = signal(false);
  readonly cepMessage = signal('');
  readonly classId = contextParam(this.route.snapshot, 'turma') ?? '';
  readonly group = computed(() => this.classes.get(this.classId));
  readonly studentId = contextParam(this.route.snapshot, 'aluno');
  readonly student = this.classes.roster(this.classId).find(({ id }) => id === this.studentId);
  readonly today = localDate();
  readonly fields = ([
    'cpf', 'dataNascimento', 'email', 'telefone', 'cep', 'logradouro', 'numero', 'bairro',
    'cidade', 'uf', 'nomeMae', 'nomePai',
  ] as (keyof StudentDetails)[]).map((key) => ({
    key,
    label: studentFields[key],
    placeholder: ({ cpf: '000.000.000-00', email: 'nome@exemplo.com', telefone: '(00) 00000-0000', logradouro: 'Rua, avenida ou praça', numero: 'Ex.: 123', bairro: 'Nome do bairro', cidade: 'Nome da cidade', uf: 'Ex.: SP', cep: '00000-000', nomeMae: 'Nome completo da mãe', nomePai: 'Nome completo do pai' } as Partial<Record<keyof StudentDetails, string>>)[key] ?? '',
    mask: (['cpf', 'cep', 'telefone'].includes(key) ? key : null) as InputMaskType | null,
  }));
  readonly back = returnTo(this.route.snapshot, `/turmas/${this.classId}/alunos`);
  readonly backLink = this.router.parseUrl(this.back);
  readonly message = signal('');
  readonly isError = signal(false);
  readonly name = new FormControl(this.student?.nome ?? '', {
    nonNullable: true,
    validators: requiredText(100),
  });
  readonly form = new FormGroup({
    name: this.name,
    details: new FormGroup(Object.fromEntries(this.fields.map(({ key }) => [
      key, new FormControl(this.student?.[key] ?? '', {
        nonNullable: true,
        validators: [
          Validators.maxLength(key === 'uf' ? 2 : 150),
          ...(key === 'email' ? [Validators.email] : []),
          ...(key === 'cpf' ? [Validators.pattern(/^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/)] : []),
          ...(key === 'cep' ? [Validators.pattern(/^(\d{8}|\d{5}-\d{3})$/)] : []),
        ],
      }),
    ]))),
  });

  constructor() {
    const draft = restoreOnReload(() => this.form.dirty ? this.form.getRawValue() : null);
    if (draft) {
      this.form.patchValue(draft);
      this.form.markAsDirty();
    }
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  async searchCep(): Promise<void> {
    if (this.searchingCep()) return;
    const details = this.form.controls.details;
    const cep = details.controls['cep'].value.replace(/\D/g, '');
    this.cepMessage.set('');
    if (cep.length !== 8) {
      this.cepMessage.set('Informe um CEP com 8 dígitos.');
      return;
    }
    const previous = details.getRawValue();
    this.searchingCep.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<{ erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string }>(
          `https://viacep.com.br/ws/${cep}/json/`,
        ).pipe(timeout(10000)),
      );
      if (this.requests.saving() || details.controls['cep'].value.replace(/\D/g, '') !== cep) return;
      if (result.erro) {
        this.cepMessage.set('CEP não encontrado. Confira o número e tente novamente.');
        return;
      }
      if (typeof result.localidade !== 'string' || typeof result.uf !== 'string') {
        throw new Error('Resposta de CEP inválida.');
      }
      const address = { logradouro: result.logradouro, bairro: result.bairro, cidade: result.localidade, uf: result.uf };
      for (const [key, value] of Object.entries(address)) {
        const control = details.controls[key];
        if (typeof value === 'string' && value && control.value === previous[key] && control.value !== value) {
          control.setValue(value);
          control.markAsDirty();
        }
      }
    } catch {
      if (details.controls['cep'].value.replace(/\D/g, '') === cep)
        this.cepMessage.set('Não foi possível consultar o CEP. Tente novamente ou preencha o endereço manualmente.');
    } finally {
      this.searchingCep.set(false);
    }
  }

  async saveChanges(navigateAfterSave = false): Promise<boolean> {
    if (this.requests.saving()) return false;
    this.form.markAllAsTouched();
    const birthDate = this.form.controls.details.controls['dataNascimento'];
    if (birthDate.value && (!isDate(birthDate.value) || birthDate.value > this.today))
      birthDate.setErrors({ birthDate: true });
    if (this.form.invalid) {
      this.isError.set(true);
      this.message.set('Confira o nome e os dados informados.');
      return false;
    }

    const group = this.group();
    if (!group?.ativa) {
      this.isError.set(true);
      this.message.set('Esta turma está arquivada e não permite novas matrículas.');
      return false;
    }

    try {
      const input = { ...this.form.controls.details.getRawValue(), nome: this.name.value };
      if (this.studentId) await this.classes.updateStudent(group.id, this.studentId, input);
      else await this.classes.addStudent(group.id, input);
      this.form.markAsPristine();
      if (navigateAfterSave) void this.router.navigateByUrl(this.backLink);
      return true;
    } catch (error: unknown) {
      this.isError.set(true);
      this.message.set(errorMessage(error));
      return false;
    }
  }
}
