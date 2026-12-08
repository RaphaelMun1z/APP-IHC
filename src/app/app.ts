import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FeedbackPopup } from './shared/ui/feedback-popup';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, FeedbackPopup],
  template: `
    @if (starting()) {
      <div class="startup" role="status" aria-live="polite">Verificando sessão…</div>
    }
    <router-outlet (activate)="starting.set(false)" />
    <app-feedback-popup />
  `,
  styles: `
    .startup {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      color: #e2e8f0;
      font-size: 0.875rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly starting = signal(true);
}
