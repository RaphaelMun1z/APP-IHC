import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CatalogStore } from '../../academic/catalog.store';
import type { CourseModule } from '../../domain/models';
import { ListHeader } from '../../shared/ui/list-header';
import { Pagination, TablePage } from '../../shared/ui/pagination';

@Component({
  selector: 'app-academic-catalog',
  imports: [ListHeader, Pagination],
  templateUrl: './academic-catalog.html',
  styleUrl: './academic-catalog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcademicCatalog {
  private readonly catalog = inject(CatalogStore).catalog;
  lessons(module: CourseModule) {
    const curriculum = module.curriculo ?? [];
    const legacy = module.licoes.flatMap((titulo, index) =>
      curriculum.some((lesson) => lesson.titulo === titulo) ? [] : [{ titulo, numero: index + 1 }],
    );
    return [...curriculum, ...legacy].sort((a, b) => a.numero - b.numero);
  }
  readonly courses = computed(() => this.catalog().cursos);
  readonly people = computed(() => [
    ...this.catalog().professores.map((person) => ({ ...person, role: 'Professor' })),
    ...(this.catalog().coordenadores ?? []).map((person) => ({
      ...person,
      role: 'Coordenação',
      telefone: '',
    })),
  ]);
  readonly coursePaging = new TablePage(() => this.courses().length);
  readonly visibleCourses = computed(() => this.coursePaging.slice(this.courses()));
  readonly peoplePaging = new TablePage(() => this.people().length);
  readonly visiblePeople = computed(() => this.peoplePaging.slice(this.people()));
}
