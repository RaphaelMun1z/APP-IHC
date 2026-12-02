import { ChangeDetectionStrategy, Component, Injectable, computed, inject, signal } from '@angular/core';

import { Modal } from './modal';

type ConfirmChoice = 'cancel' | 'confirm' | 'save';

interface ConfirmOptions {
  title?: string;
  cancelLabel?: string;
  confirmLabel?: string;
  confirmIcon?: string;
  saveLabel?: string;
  items?: readonly string[];
  itemNoun?: string;
}

interface ConfirmRequest {
  title: string;
  message: string;
  cancelLabel: string;
  confirmLabel: string;
  confirmIcon: string;
  saveLabel?: string;
  items: readonly string[];
  moreCount: number;
  itemNoun: string;
  resolve: (choice: ConfirmChoice) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  readonly request = signal<ConfirmRequest | null>(null);

  async confirm(message: string, options: ConfirmOptions = {}): Promise<boolean> {
    return (await this.choose(message, options)) === 'confirm';
  }

  choose(message: string, options: ConfirmOptions): Promise<ConfirmChoice> {
    this.answer('cancel');
    return new Promise((resolve) => {
      this.request.set({
        title: options.title ?? 'Confirmar ação',
        message,
        cancelLabel: options.cancelLabel ?? 'Cancelar',
        confirmLabel: options.confirmLabel ?? 'Confirmar',
        confirmIcon: options.confirmIcon ?? 'check',
        saveLabel: options.saveLabel,
        items: (options.items ?? []).slice(0, 10),
        moreCount: Math.max(0, (options.items?.length ?? 0) - 10),
        itemNoun: options.itemNoun ?? 'itens',
        resolve,
      });
    });
  }

  answer(choice: ConfirmChoice): void {
    const request = this.request();
    this.request.set(null);
    request?.resolve(choice);
  }
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [Modal],
  template: `
    @for (request of requests(); track request) {
      <app-modal
        [open]="true"
        [confirmation]="true"
        [compact]="true"
        [title]="request.title"
        [showCloseButton]="!request.saveLabel"
        [descriptionId]="request.message ? 'confirm-dialog-message' : undefined"
        (closed)="answer($event)"
      >
        @if (request.message) {
          <p class="confirm-copy" id="confirm-dialog-message">{{ request.message }}</p>
        }
        @if (request.items.length) {
          <ul class="confirm-items" aria-label="Registros que serão excluídos">
            @for (item of request.items; track item) {
              <li>{{ item }}</li>
            }
          </ul>
          @if (request.moreCount) {
            <p class="confirm-more">E mais {{ request.moreCount }} {{ request.itemNoun }}.</p>
          }
        }
        <form class="confirm-actions" [class.with-save]="request.saveLabel" method="dialog">
          <button class="app-button form-action" type="submit" value="cancel">
            {{ request.cancelLabel }}
          </button>
          @if (request.saveLabel; as saveLabel) {
            <button class="app-button form-action primary" type="submit" value="save">
              {{ saveLabel }}
            </button>
          }
          <button class="app-button form-action danger" type="submit" value="confirm">
            @if (!request.saveLabel) {
              <span class="material-symbols-outlined" aria-hidden="true">{{ request.confirmIcon }}</span>
            }
            {{ request.confirmLabel }}
          </button>
        </form>
      </app-modal>
    }
  `,
  styles: `
    .confirm-copy {
      margin: 0;
      line-height: 1.55;
    }
    .confirm-items {
      display: grid;
      gap: 0.375rem;
      max-height: 13rem;
      margin: 0.875rem 0 0;
      padding: 0;
      overflow: auto;
      list-style: none;
    }
    .confirm-items li {
      padding: 0.5rem 0.75rem;
      border: 1px solid #e2e8f0;
      border-radius: var(--radius-control);
      background: #f8fafc;
      font-size: 0.875rem;
    }
    .confirm-more {
      margin: 0.625rem 0 0;
      color: #64748b;
      font-size: 0.8125rem;
    }
    .confirm-actions {
      --form-action-width: 100%;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-2);
      margin-top: var(--space-6);
    }
    .confirm-actions.with-save {
      grid-template-columns: minmax(0, 1fr);
    }
    .confirm-actions:first-child {
      margin-top: 0;
    }
    .confirm-actions button {
      min-width: 0;
      padding-inline: var(--space-2);
      overflow-wrap: anywhere;
    }
    .confirm-actions .material-symbols-outlined {
      font-size: 1.125rem;
    }

  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  private readonly confirm = inject(ConfirmDialogService);
  readonly requests = computed(() => {
    const request = this.confirm.request();
    return request ? [request] : [];
  });

  answer(choice: string): void {
    this.confirm.answer(choice === 'confirm' || choice === 'save' ? choice : 'cancel');
  }
}
