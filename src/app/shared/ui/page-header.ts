import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PageNavigation } from '../../core/navigation/page-navigation';
import { Action } from './action';
import { Breadcrumbs } from './breadcrumbs';
import { ClassesStore } from '../../features/classes/classes.store';
import { Tooltip } from './tooltip';
import { DataState } from '../../core/api/data-state';

@Component({
  selector: 'app-page-header',
  imports: [Action, RouterLink, Breadcrumbs, Tooltip],
  template: `<header class="page-header">
    <app-breadcrumbs [items]="navigation.page().crumbs" />
    <div class="page-title-row">
      @if (navigation.page().crumbs.length > 1) {
        <a class="back-button" [routerLink]="navigation.back()" aria-label="Voltar" title="Voltar"
          ><span class="material-symbols-outlined" aria-hidden="true">arrow_back</span></a
        >
      }
      <h1 [attr.aria-label]="navigation.page().title">
        @if (classPin()) {
          <span class="full-title">{{ navigation.page().title }}</span>
          <span class="compact-title">{{ navigation.page().compactTitle }}</span>
        } @else { {{ navigation.page().title }} }
      </h1>
      @if (classPin(); as pin) {
        <button
          appAction="push_pin"
          class="icon-button pin-action"
          [class.is-pinned]="classes.isPinned(pin.id)"
          type="button"
          [attr.aria-pressed]="classes.isPinned(pin.id)"
          [title]="classes.isPinned(pin.id) ? 'Desafixar turma' : 'Fixar turma'"
          [attr.aria-label]="(classes.isPinned(pin.id) ? 'Desafixar ' : 'Fixar ') + pin.name"
          (click)="togglePin(pin.id)"
        ></button>
      }
      @if (isClassesPage() && data.ready()) {
        <a appAction="add" class="app-button primary new-class-action" routerLink="/turma-form">Nova turma</a>
      }
    </div>
    @if (pinMessage()) {
      <p role="status">{{ pinMessage() }}</p>
    }
    @if (navigation.page().context) {
      <p class="page-context">{{ navigation.page().context }}</p>
    }
  </header>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeader {
  private readonly router = inject(Router);
  readonly classes = inject(ClassesStore);
  readonly data = inject(DataState);
  readonly navigation = inject(PageNavigation);
  readonly pinMessage = signal('');
  readonly isClassesPage = computed(() => {
    const segments = this.router.parseUrl(this.navigation.url()).root.children['primary']?.segments ?? [];
    return segments.length === 1 && segments[0].path === 'turmas';
  });
  readonly classPin = computed(() => {
    const url = this.navigation.url();
    const segments =
      this.router.parseUrl(url).root.children['primary']?.segments.map((segment) => segment.path) ??
      [];
    const classId = segments[0] === 'turmas' ? segments[1] : undefined;
    const group = classId ? this.classes.get(classId) : undefined;
    return group ? { id: group.id, name: group.nome } : null;
  });
  async togglePin(id: string): Promise<void> {
    const wasPinned = this.classes.isPinned(id);
    try {
      await this.classes.togglePinned(id);
      this.pinMessage.set(
        wasPinned ? 'Turma desafixada.' : 'Turma fixada no menu.',
      );
    } catch {
      this.pinMessage.set('Não foi possível atualizar a turma fixada. Tente novamente.');
    }
  }
}
