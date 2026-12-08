import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { ConfirmDialogService } from './confirm-dialog.service';
import { Modal } from './modal';

@Component({
  selector: 'app-confirm-dialog',
  imports: [Modal],
  template: `
    @for (request of requests(); track request) {
      <app-modal
        [open]="true"
        [confirmation]="true"
        [title]="request.title"
        descriptionId="confirm-dialog-description"
        (closed)="service.answer(request, $event)"
      >
        <div
          modal-illustration
          class="confirm-illustration"
          [class.is-destructive]="request.destructive && !request.saveLabel"
          aria-hidden="true"
        >
          @if (request.confirmIcon === 'delete') {
            <span class="trash-lid"></span>
            <span class="trash-bin"><span></span></span>
          } @else {
            <span class="material-symbols-outlined">{{ request.confirmIcon ?? 'edit_note' }}</span>
          }
          <span class="illustration-ground"></span>
        </div>
        <p class="confirm-copy" id="confirm-dialog-description">{{ request.description }}</p>
        <form class="confirm-actions" method="dialog">
          @if (request.saveLabel) {
            <button class="app-button form-action discard" type="submit" value="confirm">
              {{ request.confirmLabel }}
            </button>
          }
          <button
            class="app-button form-action"
            type="submit"
            value="cancel"
            data-dialog-initial-focus
          >
            {{ request.cancelLabel }}
          </button>
          @if (request.saveLabel; as saveLabel) {
            <button class="app-button form-action primary" type="submit" value="save">
              {{ saveLabel }}
            </button>
          } @else {
            <button
              class="app-button form-action"
              [class.danger]="request.destructive"
              [class.primary]="!request.destructive"
              type="submit"
              value="confirm"
            >
              {{ request.confirmLabel }}
            </button>
          }
        </form>
      </app-modal>
    }
  `,
  styles: `
    .confirm-illustration {
      --illustration-color: var(--color-primary);
      position: relative;
      display: grid;
      place-items: center;
      width: 12rem;
      max-width: 100%;
      height: clamp(6rem, 29vw, 9.25rem);
      color: var(--illustration-color);
    }
    .confirm-illustration.is-destructive {
      --illustration-color: #f33340;
    }
    .confirm-illustration::before,
    .confirm-illustration::after {
      position: absolute;
      font-weight: 700;
      line-height: 1;
      content: '+';
    }
    .confirm-illustration::before {
      inset: 18% auto auto 17%;
    }
    .confirm-illustration::after {
      inset: 0 17% auto auto;
    }
    .confirm-illustration .material-symbols-outlined {
      font-size: clamp(3.75rem, 16vw, 5.25rem);
    }
    .trash-lid {
      position: absolute;
      top: 23%;
      width: 4.7rem;
      height: 0.8rem;
      border-radius: 0.55rem 0.55rem 0.14rem 0.14rem;
      background: currentColor;
      transform: rotate(-10deg);
    }
    .trash-lid::before {
      position: absolute;
      top: -0.52rem;
      left: 32%;
      width: 36%;
      height: 0.65rem;
      border: 0.28rem solid currentColor;
      border-radius: 0.38rem 0.38rem 0 0;
      content: '';
    }
    .trash-bin {
      position: absolute;
      top: 39%;
      width: 4rem;
      height: 48%;
      border-radius: 0.18rem 0.18rem 0.9rem 0.9rem;
      background: currentColor;
      clip-path: polygon(0 0, 100% 0, 88% 100%, 12% 100%);
    }
    .trash-bin::before,
    .trash-bin::after,
    .trash-bin span {
      position: absolute;
      inset: 14% auto 14% calc(50% - 0.13rem);
      width: 0.26rem;
      border-radius: 1rem;
      background: var(--color-surface);
      content: '';
    }
    .trash-bin::before {
      transform: translateX(-0.8rem);
    }
    .trash-bin::after {
      transform: translateX(0.8rem);
    }
    .illustration-ground {
      position: absolute;
      bottom: 0;
      width: 78%;
      height: 0.55rem;
      border-radius: 50%;
      background: currentColor;
      opacity: 0.1;
    }
    .confirm-copy {
      max-width: 42ch;
      margin-inline: auto;
      color: var(--color-secondary-text);
      font-size: var(--font-size-control);
      line-height: 1.5;
      text-align: center;
    }
    .confirm-actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--space-2);
      margin-top: var(--space-6);
    }
    .confirm-actions button {
      width: auto;
      min-width: 0;
      min-height: var(--control-height);
      padding: var(--space-2) var(--space-3);
      overflow-wrap: anywhere;
    }
    .confirm-actions .discard {
      margin-inline-end: auto;
      border-color: transparent;
      background: transparent;
      color: var(--color-danger);
    }
    .confirm-actions .discard:hover {
      background: var(--color-danger-surface);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  readonly service = inject(ConfirmDialogService);
  readonly requests = computed(() => {
    const request = this.service.request();
    return request ? [request] : [];
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.service.dismiss());
  }
}
