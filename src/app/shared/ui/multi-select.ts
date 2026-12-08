import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { toggleValue } from '../utils/collections';

export interface MultiSelectItem {
  readonly id: string;
  readonly label: string;
}

const alphabetic = new Intl.Collator('pt-BR', { sensitivity: 'base' });

function searchText(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}

@Component({
  selector: 'app-multi-select',
  templateUrl: './multi-select.html',
  styleUrl: './multi-select.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MultiSelect {
  readonly items = input.required<readonly MultiSelectItem[]>();
  readonly selectedIds = input.required<readonly string[]>();
  readonly selectedIdsChange = output<readonly string[]>();
  readonly searchLabel = input('Pesquisar por nome');
  readonly listLabel = input('Lista de opções');
  readonly emptyMessage = input('Nenhum resultado encontrado.');
  readonly emptySelectionMessage = input('Nenhum item selecionado.');

  readonly query = signal('');
  readonly onlySelected = signal(false);
  private readonly term = computed(() => searchText(this.query().trim()));
  readonly searching = computed(() => !!this.term());
  readonly selected = computed(() => new Set(this.selectedIds()));
  private readonly sorted = computed(() =>
    this.items()
      .map((item) => ({ ...item, searchLabel: searchText(item.label) }))
      .sort((a, b) => alphabetic.compare(a.label, b.label)),
  );
  readonly selectedCount = computed(
    () => this.items().filter(({ id }) => this.selected().has(id)).length,
  );
  readonly visibleItems = computed(() => {
    const term = this.term();
    const onlySelected = this.onlySelected();
    const selected = this.selected();
    return this.sorted().filter(
      ({ id, searchLabel }) => searchLabel.includes(term) && (!onlySelected || selected.has(id)),
    );
  });
  readonly canSelectAll = computed(() =>
    this.visibleItems().some(({ id }) => !this.selected().has(id)),
  );
  readonly canClear = computed(() =>
    this.searching()
      ? this.visibleItems().some(({ id }) => this.selected().has(id))
      : this.selected().size > 0,
  );

  toggle(id: string, checkbox: HTMLInputElement, selectedFilter: HTMLButtonElement): void {
    if (this.onlySelected() && !checkbox.checked && checkbox.matches(':focus')) {
      const row = checkbox.closest('li');
      const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
      const nextFocus = neighbor?.querySelector('input') ?? selectedFilter;
      nextFocus.focus();
    }
    this.selectedIdsChange.emit(toggleValue(this.selectedIds(), id));
  }

  selectAll(): void {
    const ids = new Set(this.selected());
    for (const { id } of this.visibleItems()) ids.add(id);
    this.selectedIdsChange.emit([...ids]);
  }

  clear(): void {
    if (!this.searching()) {
      this.selectedIdsChange.emit([]);
      return;
    }
    const visible = new Set(this.visibleItems().map(({ id }) => id));
    this.selectedIdsChange.emit(this.selectedIds().filter((id) => !visible.has(id)));
  }
}
