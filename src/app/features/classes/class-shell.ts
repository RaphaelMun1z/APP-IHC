import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { classListReturn, navigationUrl } from '../../core/navigation/context';
import { ClassesStore } from './classes.store';
import { Action } from '../../shared/ui/action';
import { RouteMotion } from '../../core/navigation/route-motion';

@Component({
  selector: 'app-class-shell',
  imports: [Action, RouterLink, RouterOutlet, RouteMotion],
  styleUrl: './class-shell.scss',
  template: `
    <div class="class-workspace">
      @if (!group()) {
        <main class="app-page surface content-scroll">
          <p role="status">Turma não encontrada ou sem permissão de acesso.</p>
          <a appAction="arrow_back" class="app-button" routerLink="/turmas">Voltar às turmas</a>
        </main>
      } @else {
        <div class="class-tabs-toolbar">
          <div class="context-tabs-scroll">
            <nav class="context-tabs" aria-label="Navegação da turma">
              @for (tab of tabs; track tab.path) {
                <a
                  [routerLink]="['/turmas', id(), tab.path]"
                  [queryParams]="{ retorno: back() }"
                  [class.active]="isSelected(tab.path)"
                  [attr.aria-current]="isSelected(tab.path) ? 'page' : null"
                  ><span class="material-symbols-outlined" aria-hidden="true">{{ tab.icon }}</span
                  >{{ tab.title }}</a
                >
              }
            </nav>
          </div>
          @if (section() === 'alunos' && group()?.ativa) {
            <a
              appAction="person_add"
              class="app-button primary class-toolbar-action"
              [routerLink]="['/turmas', id(), 'alunos', 'novo']"
              [queryParams]="{ retorno: studentListUrl() }"
              >Cadastrar aluno</a
            >
          } @else if (isSelected('aulas') && group()?.ativa && classes.canTeach(id())) {
            <a
              appAction="add"
              class="app-button primary class-toolbar-action"
              [routerLink]="['/turmas', id(), 'aulas', 'nova']"
              [queryParams]="{ retorno: back() }"
              >Registrar aula</a
            >
          }
        </div>

        <router-outlet appRouteMotion (activate)="updateSection()" />
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassShell {
  readonly section = signal('');
  constructor() {
    this.updateSection();
  }
  updateSection(): void {
    const segments =
      this.router
        .parseUrl(navigationUrl(this.router))
        .root.children['primary']?.segments.map((segment) => segment.path) ?? [];
    const section = segments[2] ?? '';
    this.section.set(
      section === 'alunos' && segments[3]
        ? 'student-registration'
        : section === 'registros'
          ? 'lesson'
          : section,
    );
  }
  isSelected(path: string): boolean {
    return (
      this.section() === path ||
      (path === 'alunos' && this.section() === 'student-registration') ||
      (path === 'aulas' && this.section() === 'lesson')
    );
  }
  private readonly router = inject(Router);
  readonly classes = inject(ClassesStore);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  readonly id = computed(() => this.params().get('turma') ?? '');
  readonly group = computed(() => this.classes.get(this.id()));
  readonly studentListUrl = computed(() => `/turmas/${this.id()}/alunos`);
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  readonly back = computed(() => classListReturn(this.query().get('retorno'), this.router));
  readonly tabs = [
    { path: 'visao-geral', title: 'Visão geral', icon: 'dashboard' },
    { path: 'alunos', title: 'Alunos', icon: 'groups' },
    { path: 'aulas', title: 'Aulas', icon: 'menu_book' },
  ];
}
