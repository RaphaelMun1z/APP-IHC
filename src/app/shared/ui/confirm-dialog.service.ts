import { Injectable, signal } from '@angular/core';

type ConfirmChoice = 'cancel' | 'confirm' | 'save';

interface ConfirmOptions {
  readonly title: string;
  readonly description: string;
  readonly cancelLabel: string;
  readonly confirmLabel: string;
  readonly confirmIcon?: string;
  readonly saveLabel?: string;
  readonly destructive?: boolean;
}

interface ConfirmRequest extends ConfirmOptions {
  readonly resolve: (choice: ConfirmChoice) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly active = signal<ConfirmRequest | null>(null);
  readonly request = this.active.asReadonly();

  async confirm(options: ConfirmOptions, signal?: AbortSignal): Promise<boolean> {
    return (await this.choose(options, signal)) === 'confirm';
  }

  choose(options: ConfirmOptions, signal?: AbortSignal): Promise<ConfirmChoice> {
    if (this.active() || signal?.aborted) return Promise.resolve('cancel');

    return new Promise((resolve) => {
      const request: ConfirmRequest = {
        ...options,
        resolve: (choice) => {
          signal?.removeEventListener('abort', cancel);
          resolve(choice);
        },
      };
      const cancel = () => this.answer(request, 'cancel');
      signal?.addEventListener('abort', cancel, { once: true });
      this.active.set(request);
    });
  }

  answer(request: ConfirmRequest, value: string): void {
    if (this.active() !== request) return;
    this.active.set(null);
    const choice =
      value === 'confirm' || (value === 'save' && request.saveLabel) ? value : 'cancel';
    request.resolve(choice);
  }

  dismiss(): void {
    const request = this.active();
    if (request) this.answer(request, 'cancel');
  }
}
