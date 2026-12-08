import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import type { ElementRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  NavigationSkipped,
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { DataDiagnostics } from '../core/api/data-diagnostics';
import { PageHeader } from './page-header';
import { ClassesStore } from '../features/classes/classes.store';
import { Feedback } from '../shared/ui/feedback';
import { LoadingSkeleton } from '../shared/ui/loading-skeleton';
import { errorMessage } from '../shared/utils/errors';
import { AcademicState } from '../academic/academic-state';
import { AcademicBootstrap } from '../academic/academic-bootstrap';
import { RequestState } from '../core/api/request-state';
import { ConfirmDialog } from '../shared/ui/confirm-dialog';
import { Tooltip } from '../shared/ui/tooltip';
import { RouteMotion } from '../core/navigation/route-motion';

@Component({
  selector: 'app-layout',
  imports: [
    LoadingSkeleton,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    RouteMotion,
    Feedback,
    PageHeader,
    ConfirmDialog,
    Tooltip,
  ],
  host: { '(document:keydown.escape)': 'closeMenu()' },
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppLayout {
  readonly classes = inject(ClassesStore);
  readonly pinnedClasses = this.classes.pinned;
  readonly unpinning = signal<ReadonlySet<string>>(new Set());
  readonly menuOpen = signal(false);
  private readonly injector = inject(Injector);
  private readonly menuToggle = viewChild<ElementRef<HTMLButtonElement>>('menuToggle');
  private readonly navigationPanel = viewChild<ElementRef<HTMLElement>>('navigationPanel');
  private readonly pageContent = viewChild<ElementRef<HTMLElement>>('pageContent');
  readonly data = inject(AcademicState);
  readonly bootstrap = inject(AcademicBootstrap);
  readonly requests = inject(RequestState);
  readonly auth = inject(AuthService);
  readonly initials = computed(() =>
    (this.auth.user()?.nome ?? '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((name) => name[0])
      .join(''),
  );
  private readonly router = inject(Router);
  private readonly diagnostics = inject(DataDiagnostics);
  private readonly navigationError = signal('');
  readonly message = computed(() => this.navigationError() || this.auth.error());
  readonly isCoordinator = computed(() => this.auth.user()?.perfil === 'coordenacao');
  readonly navigation = computed(() => [
    { path: '/turmas', icon: 'groups', title: 'Turmas' },
    { path: '/pontos-mensais', icon: 'schedule', title: 'Lançamento de horas-aula' },
    ...(this.isCoordinator()
      ? [{ path: '/coordenacao', icon: 'school', title: 'Coordenação' }]
      : []),
  ]);
  readonly storageMessages = computed(() => Object.values(this.diagnostics.errors()));

  constructor() {
    const mobileLayout = window.matchMedia(
      '(max-width: 56rem), (pointer: coarse) and (max-height: 30rem)',
    );
    const closeOnResize = (event: MediaQueryListEvent) => {
      if (!event.matches) this.menuOpen.set(false);
    };
    mobileLayout.addEventListener('change', closeOnResize);
    inject(DestroyRef).onDestroy(() => mobileLayout.removeEventListener('change', closeOnResize));
    let currentPath = this.router.url.split(/[?#]/, 1)[0];
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart || event instanceof NavigationSkipped) this.closeMenu();
      if (event instanceof NavigationEnd) {
        const nextPath = event.urlAfterRedirects.split(/[?#]/, 1)[0];
        if (nextPath !== currentPath) {
          currentPath = nextPath;
          if (mobileLayout.matches) window.scrollTo(0, 0);
          else this.pageContent()?.nativeElement.scrollTo(0, 0);
        }
      }
    });
  }

  toggleMenu(): void {
    if (this.menuOpen()) {
      this.closeMenu();
      return;
    }
    this.menuOpen.set(true);
    afterNextRender(
      () => {
        const panel = this.navigationPanel()?.nativeElement;
        if (!this.menuOpen() || !panel) return;
        panel.scrollTop = 0;
        panel.querySelector<HTMLAnchorElement>('nav a')?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  skipToContent(event: MouseEvent): void {
    event.preventDefault();
    this.pageContent()?.nativeElement.focus();
  }

  closeMenu(): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.menuToggle()?.nativeElement.focus({ preventScroll: true });
  }

  async unpinClass(id: string): Promise<void> {
    if (this.unpinning().has(id)) return;
    this.unpinning.update((ids) => new Set(ids).add(id));
    this.navigationError.set('');
    try {
      await this.classes.togglePinned(id);
    } catch {
      this.navigationError.set('Não foi possível desafixar a turma. Tente novamente.');
    } finally {
      this.unpinning.update((ids) => {
        const next = new Set(ids);
        next.delete(id);
        return next;
      });
    }
  }

  logout(): void {
    // The login entry guard ends the session only after canDeactivate succeeds.
    void this.router
      .navigate(['/login'], { info: 'logout' })
      .catch((error: unknown) => this.report(error));
  }
  report(error: unknown): void {
    this.navigationError.set(errorMessage(error));
  }
}
