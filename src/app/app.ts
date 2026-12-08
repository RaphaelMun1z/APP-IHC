import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Login } from './features/auth/login';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Login],
  template: `
    @if (starting()) {
      <app-login [checkingSession]="true" />
    }
    <router-outlet (activate)="starting.set(false)" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly starting = signal(true);
}
