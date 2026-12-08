import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { ElementRef } from '@angular/core';
import { Tooltip } from './tooltip';
let nextModalId = 0;
@Component({
  selector: 'app-modal',
  imports: [Tooltip],
  templateUrl: './modal.html',
  styleUrl: './modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Modal {
  readonly titleId = `app-modal-title-${++nextModalId}`;
  readonly title = input.required<string>();
  readonly open = input(false);
  readonly confirmation = input(false);
  readonly compact = input(false);
  readonly showCloseButton = input(true);
  readonly descriptionId = input<string>();
  readonly closed = output<string>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) {
        dialog.returnValue = '';
        dialog.showModal();
        dialog.querySelector<HTMLElement>('[data-dialog-initial-focus]')?.focus();
      } else if (!this.open() && dialog.open) dialog.close();
    });
  }
}
