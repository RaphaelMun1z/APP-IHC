import { Directive, ElementRef, forwardRef, inject, input } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';

export type InputMaskType = 'cpf' | 'cep' | 'telefone';

@Directive({
  selector: 'input[appInputMask]',
  host: {
    '(input)': 'handleInput()',
    '(blur)': 'onTouched()',
  },
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => InputMask), multi: true },
  ],
})
export class InputMask implements ControlValueAccessor {
  readonly appInputMask = input<InputMaskType | null>(null);
  private readonly element = inject(ElementRef<HTMLInputElement>).nativeElement;
  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: string | null): void {
    const text = value ?? '';
    const maxDigits = this.appInputMask() === 'cep' ? 8 : 11;
    this.element.value =
      /^[\d\s().-]+$/.test(text) && text.replace(/\D/g, '').length <= maxDigits
        ? this.format(text)
        : text;
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(disabled: boolean): void {
    this.element.disabled = disabled;
  }

  handleInput(): void {
    const value = this.element.value;
    if (!this.appInputMask()) {
      this.onChange(value);
      return;
    }
    const cursor = this.element.selectionStart ?? value.length;
    const beforeCursor = this.format(value.slice(0, cursor));
    const formatted = this.format(value);
    this.element.value = formatted;
    this.element.setSelectionRange(beforeCursor.length, beforeCursor.length);
    this.onChange(formatted);
  }

  private format(value: string): string {
    const type = this.appInputMask();
    if (!type) return value;
    const digits = value.replace(/\D/g, '').slice(0, type === 'cep' ? 8 : 11);
    if (type === 'cpf') {
      return digits
        .replace(/^(\d{3})(\d)/, '$1.$2')
        .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
    }
    if (type === 'cep') return digits.replace(/^(\d{5})(\d)/, '$1-$2');
    if (digits.length < 3) return digits ? `(${digits}` : '';
    const local = digits.slice(2);
    const split = local.length > 8 ? 5 : 4;
    return `(${digits.slice(0, 2)}) ${local.slice(0, split)}${local.length > split ? '-' + local.slice(split) : ''}`;
  }
}
