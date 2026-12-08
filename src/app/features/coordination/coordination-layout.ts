import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { RouteMotion } from '../../core/navigation/route-motion';

@Component({
  selector: 'app-coordination-layout',
  imports: [RouterLink, RouterOutlet, RouteMotion],
  templateUrl: './coordination-layout.html',
  styleUrl: './coordination-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoordinationLayout {
  private readonly router = inject(Router);
  private readonly navigation = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)),
  );
  readonly isCourses = computed(() => {
    this.navigation();
    return !/^\/coordenacao\/(equipe|professores|vinculos)(?:\/|\?|$)/.test(this.router.url);
  });
}
