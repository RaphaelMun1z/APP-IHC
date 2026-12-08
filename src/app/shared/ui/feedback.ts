import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { FeedbackNotifications } from './feedback-notifications';
@Component({
  selector: 'app-feedback',
  host: { '[hidden]': '!inline() || !messages().length' },
  template: `
    @if (inline() && messages().length) {
      <div
        class="feedback"
        [class.is-error]="error()"
        [attr.role]="error() ? 'alert' : 'status'"
        aria-atomic="true"
      >
        <span class="material-symbols-outlined" aria-hidden="true">{{
          error() ? 'error' : 'check_circle'
        }}</span>
        <div class="feedback-copy">
          @if (title()) {
            <p class="feedback-title">{{ title() }}</p>
          }
          @if (messages().length === 1) {
            <p>{{ messages()[0] }}</p>
          } @else {
            <ul>
              @for (text of messages(); track $index) {
                <li>{{ text }}</li>
              }
            </ul>
          }
        </div>
      </div>
    }
  `,
  styleUrl: './feedback.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Feedback {
  readonly message = input<string | readonly string[]>('');
  readonly title = input('');
  readonly error = input(false);
  readonly inline = input(false);
  readonly dismissed = output<void>();
  readonly messages = computed(() => {
    const message = this.message();
    return (typeof message === 'string' ? [message] : message).filter((text) => text.trim());
  });
  private readonly notifications = inject(FeedbackNotifications);
  constructor() {
    effect(() => {
      const messages = this.messages();
      if (this.inline() || !messages.length) {
        untracked(() => this.notifications.dismiss(this));
        return;
      }
      const title = this.title();
      const error = this.error();
      untracked(() => this.notifications.show({ owner: this, title, error, messages, onDismiss: () => this.dismissed.emit() }));
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.error()) this.notifications.dismiss(this);
    });
  }
}
