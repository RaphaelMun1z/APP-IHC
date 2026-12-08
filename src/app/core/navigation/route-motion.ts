import { afterNextRender, Directive, ElementRef, inject, Injector } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';

@Directive({ selector: 'router-outlet[appRouteMotion]' })
export class RouteMotion {
  constructor() {
    const outlet = inject(RouterOutlet);
    const anchor = inject(ElementRef<HTMLElement>).nativeElement;
    const injector = inject(Injector);
    outlet.activateEvents.pipe(takeUntilDestroyed()).subscribe(() => {
      afterNextRender(
        () => {
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          anchor.nextElementSibling?.animate(
            [
              { opacity: 0, transform: 'translateY(12px)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 380, easing: 'ease-out' },
          );
        },
        { injector },
      );
    });
  }
}
