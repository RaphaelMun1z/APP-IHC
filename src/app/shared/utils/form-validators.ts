import { validCpf } from './cpf';
import { Validators } from '@angular/forms';
import type { AbstractControl, ValidationErrors } from '@angular/forms';

export function requiredText(maxLength: number) {
  return [Validators.required, Validators.pattern(/\S/), Validators.maxLength(maxLength)];
}

export function cpfValidator(control: AbstractControl): ValidationErrors | null {
  return !control.value || (typeof control.value === 'string' && validCpf(control.value))
    ? null
    : { cpf: true };
}
