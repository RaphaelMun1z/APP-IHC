import { Directive, forwardRef } from '@angular/core';
import { NG_VALIDATORS } from '@angular/forms';
import type { AbstractControl, ValidationErrors, Validator } from '@angular/forms';
import { cpfValidator } from '../utils/form-validators';

@Directive({
  selector: '[appCpfValidator]',
  providers: [{ provide: NG_VALIDATORS, useExisting: forwardRef(() => CpfValidator), multi: true }],
})
export class CpfValidator implements Validator {
  validate(control: AbstractControl): ValidationErrors | null {
    return cpfValidator(control);
  }
}
