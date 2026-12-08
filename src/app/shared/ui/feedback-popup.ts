import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { FeedbackNotifications } from './feedback-notifications';

@Component({
  selector: 'app-feedback-popup',
  template: `
    <div class="feedback-popups" aria-label="Notificações">
      @for (item of notifications.notifications(); track item.owner) {
        <div
          class="feedback-popup"
          [class.is-error]="item.error"
          [attr.role]="item.error ? 'alert' : 'status'"
          aria-atomic="true"
        >
          <span class="material-symbols-outlined feedback-icon" aria-hidden="true">{{
            item.error ? 'error' : 'check_circle'
          }}</span>
          <div class="feedback-copy">
            @if (item.title) {
              <p class="feedback-title">{{ item.title }}</p>
            }
            @if (item.messages.length === 1) {
              <p>{{ item.messages[0] }}</p>
            } @else {
              <ul>
                @for (message of item.messages; track $index) {
                  <li>{{ message }}</li>
                }
              </ul>
            }
          </div>
          <button
            type="button"
            class="feedback-close"
            aria-label="Fechar notificação"
            title="Fechar notificação"
            (click)="notifications.dismiss(item.owner, true)"
          >
            <span class="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .feedback-popups {
      position: fixed;
      z-index: 19000;
      inset: 1rem 1rem auto auto;
      display: grid;
      gap: 0.5rem;
      width: min(24rem, calc(100vw - 2rem));
      max-height: calc(100dvh - 2rem);
      overflow-y: auto;
      pointer-events: none;
    }
    .feedback-popup {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: start;
      gap: 0.5rem;
      padding: 0.75rem;
      border: 1px solid var(--color-success-border);
      border-radius: var(--radius-control);
      background: var(--color-success-surface);
      color: var(--color-success);
      box-shadow: 0 4px 16px rgb(15 23 42 / 14%);
      font-size: var(--font-size-control);
      line-height: 1.5;
      overflow-wrap: anywhere;
      pointer-events: auto;
    }
    .feedback-popup.is-error {
      border-color: var(--color-danger-border);
      background: var(--color-danger-surface);
      color: var(--color-danger-hover);
    }
    .feedback-icon {
      font-size: 1.25rem;
      margin-top: 0.125rem;
    }
    .feedback-title {
      font-weight: 600;
      margin-bottom: 0.25rem;
    }
    .feedback-close {
      display: grid;
      place-items: center;
      width: 2rem;
      height: 2rem;
      margin: -0.375rem -0.375rem 0 0;
      border: 0;
      border-radius: var(--radius-control);
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
    .feedback-close:hover {
      background: rgb(0 0 0 / 8%);
    }
    .feedback-close .material-symbols-outlined {
      font-size: 1.25rem;
    }
    ul {
      margin: 0;
      padding-left: 1.25rem;
      list-style: disc;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeedbackPopup {
  readonly notifications = inject(FeedbackNotifications);

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (
          event instanceof NavigationEnd &&
          event.urlAfterRedirects.split(/[?#]/, 1)[0] === '/login'
        ) {
          this.notifications.clear();
        }
      });
  }
}
