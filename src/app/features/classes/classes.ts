import { Action } from '../../shared/ui/action';
import { DataTable } from '../../shared/ui/data-table';
import { ListHeader } from '../../shared/ui/list-header';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ClassesStore } from './classes.store';
import { Feedback } from '../../shared/ui/feedback';
import { errorMessage } from '../../shared/utils/errors';
import { Pagination, TablePage } from '../../shared/ui/pagination';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog';
import { Tooltip } from '../../shared/ui/tooltip';

@Component({
  selector: 'app-classes',
  imports: [
    Tooltip,
    Action,
    DataTable,
    ListHeader,
    RouterLink,
    Feedback,
    Pagination,
  ],
  templateUrl: './classes.html',
  styleUrl: './classes.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Classes {
  readonly store = inject(ClassesStore);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly currentUrl = computed(() => this.router.serializeUrl(this.router.createUrlTree(['/turmas'])));
  readonly filtered = computed(() =>
    [...this.store.accessible()].sort((a, b) => Number(this.store.isPinned(b.id)) - Number(this.store.isPinned(a.id))),
  );
  readonly paging = new TablePage(() => this.filtered().length);
  readonly visible = computed(() => this.paging.slice(this.filtered()));
  readonly message = signal(
    this.route.snapshot.queryParamMap.has('indisponivel')
      ? 'Turma não encontrada ou sem permissão de acesso.'
      : '',
  );
  readonly isError = signal(false);
  async togglePin(id: string): Promise<void> {
    try {
      const wasPinned = this.store.isPinned(id);
      await this.store.togglePinned(id);
      this.isError.set(false);
      this.message.set(
        wasPinned ? 'Turma removida da tela inicial.' : 'Turma fixada na tela inicial.',
      );
    } catch (error: unknown) {
      this.isError.set(true);
      this.message.set(errorMessage(error));
    }
  }
  async remove(id: string): Promise<void> {
    const confirmed = await this.confirm.confirm(
      'Também serão removidos os registros de aulas, frequências e avaliações vinculados a esta turma:',
      {
        title: 'Excluir esta turma?',
        confirmLabel: 'Excluir',
        confirmIcon: 'delete',
        items: [this.store.get(id)?.nome ?? id],
      },
    );
    if (!confirmed) return;
    try {
      await this.store.delete([id]);
      this.isError.set(false);
      this.message.set('Turma excluída.');
    } catch (error: unknown) {
      this.isError.set(true);
      this.message.set(errorMessage(error));
    }
  }
}
