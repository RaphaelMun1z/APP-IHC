import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Login } from './features/auth/login';
import { FeedbackPopup } from './shared/ui/feedback-popup';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Login, FeedbackPopup],
  template: `
    @if (starting()) {
      <app-login [checkingSession]="true" />
    }
    <router-outlet (activate)="starting.set(false)" />
    <app-feedback-popup />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly starting = signal(true);
}
