import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
interface FilterChip {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}
let filterPanelId = 0;

@Component({
  selector: 'app-filter-panel',
  template: `<section class="filter-shell" aria-label="Filtros da listagem">
    <div class="filter-toolbar">
      <button
        class="filter-toggle"
        type="button"
        [attr.aria-label]="activeCount() ? 'Filtros, ' + activeCount() + ' ativos' : 'Filtros'"
        [title]="activeCount() ? 'Filtros (' + activeCount() + ' ativos)' : 'Filtros'"
        [attr.aria-expanded]="expanded()"
        [attr.aria-controls]="contentId"
        (click)="toggleFilters()"
      >
        <span class="material-symbols-outlined" aria-hidden="true">filter_list</span>
      </button>
      @if (activeCount() || expanded()) {
        <button
          class="filter-clear"
          type="button"
          aria-label="Limpar filtros"
          title="Limpar filtros"
          (click)="clearAndClose()"
        >
          <span class="material-symbols-outlined" aria-hidden="true">filter_alt_off</span>
        </button>
      }
    </div>
    @if (chips().length) {
      <div class="filter-chip-row">
        <div class="filter-chips" role="group" aria-label="Filtros ativos">
          @for (chip of chips(); track chip.key) {
            <span class="filter-chip">
              <span class="filter-chip-label">{{ chip.label }}:</span>
              <span class="filter-chip-value">{{ chip.value }}</span>
              <button
                type="button"
                class="filter-chip-remove"
                [attr.aria-label]="'Remover filtro ' + chip.label + ': ' + chip.value"
                [title]="'Remover filtro ' + chip.label + ': ' + chip.value"
                (click)="removeFilter.emit(chip.key)"
              >
                <span class="material-symbols-outlined" aria-hidden="true">close</span>
              </button>
            </span>
          }
        </div>
      </div>
    }
    <div
      [id]="contentId"
      class="filter-content"
      [hidden]="!expanded()"
      (change)="applyFilters.emit()"
    >
      <ng-content />
    </div>
  </section>`,
  styles: `
    @media (prefers-reduced-motion: no-preference) {
      .filter-content:not([hidden]) {
        animation: filter-reveal 240ms ease-out both;
      }
    }
    @keyframes filter-reveal {
      from {
        opacity: 0;
        transform: translateY(-6px);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterPanel {
  readonly contentId = `filter-panel-${++filterPanelId}`;
  readonly chips = input<readonly FilterChip[]>([]);
  readonly activeCount = computed(() => this.chips().length);
  readonly initiallyExpanded = input(false);
  readonly removeFilter = output<string>();
  readonly clearFilters = output<void>();
  readonly applyFilters = output<void>();
  readonly expanded = linkedSignal(() => this.initiallyExpanded());

  toggleFilters(): void {
    this.expanded.update((open) => !open);
  }

  clearAndClose(): void {
    this.expanded.set(false);
    this.clearFilters.emit();
  }
}
