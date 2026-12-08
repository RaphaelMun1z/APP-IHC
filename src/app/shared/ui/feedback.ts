import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
@Component({
  selector: 'app-feedback',
  host: { '[hidden]': '!messages().length' },
  template: `
    @if (messages().length) {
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
  readonly messages = computed(() => {
    const message = this.message();
    return (typeof message === 'string' ? [message] : message).filter((text) => text.trim());
  });
}
