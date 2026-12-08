import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogStore } from '../../academic/catalog.store';
import { Action } from '../../shared/ui/action';
import { Pagination, TablePage } from '../../shared/ui/pagination';
import { DataTable } from '../../shared/ui/data-table';

@Component({
  selector: 'app-entity-list',
  imports: [Action, RouterLink, Pagination, DataTable],
  templateUrl: './entity-list.html',
  styleUrl: './entity-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntityList {
  private readonly route = inject(ActivatedRoute);
  private readonly catalog = inject(CatalogStore).catalog;
  readonly kind: string = this.route.snapshot.data['kind'];
  readonly search = signal('');
  readonly course = signal('');
  readonly labels: Record<string, { plural: string; singular: string; route: string }> = {
    curso: { plural: 'Cursos', singular: 'curso', route: 'cursos' },
    modulo: { plural: 'Módulos', singular: 'módulo', route: 'modulos' },
    licao: { plural: 'Lições', singular: 'lição', route: 'licoes' },
    professor: { plural: 'Professores', singular: 'professor', route: 'professores' },
    coordenador: { plural: 'Coordenação pedagógica', singular: 'coordenador', route: 'equipe' },
  };
  readonly label = this.labels[this.kind];
  readonly courses = computed(() => this.catalog().cursos);
  readonly rows = computed(() => {
    const catalog = this.catalog();
    if (this.kind === 'curso')
      return catalog.cursos.map((item) => ({
        id: item.id,
        name: item.nome,
        detail: item.area ?? '',
        parent: '',
        module: '',
      }));
    if (this.kind === 'modulo')
      return catalog.cursos.flatMap((course) =>
        course.modulos.map((item) => ({
          id: item.id,
          name: item.nome,
          detail: course.nome,
          parent: course.id,
          module: item.id,
        })),
      );
    if (this.kind === 'licao')
      return catalog.cursos.flatMap((course) =>
        course.modulos.flatMap((module) =>
          module.licoes.map((title, index) => ({
            id: `${module.id}-${index}`,
            name: title,
            detail: `${course.nome} · ${module.nome}`,
            parent: course.id,
            module: module.id,
          })),
        ),
      );
    const people = this.kind === 'professor' ? catalog.professores : (catalog.coordenadores ?? []);
    return people.map((person) => ({
      id: person.id,
      name: person.nome,
      detail: person.email ?? '',
      parent: '',
      module: '',
    }));
  });
  readonly filtered = computed(() => {
    const query = this.search().trim().toLocaleLowerCase('pt-BR');
    return this.rows().filter(
      (row) =>
        (!this.course() || row.parent === this.course()) &&
        `${row.name} ${row.detail}`.toLocaleLowerCase('pt-BR').includes(query),
    );
  });
  readonly paging = new TablePage(() => this.filtered().length);
  readonly visible = computed(() => this.paging.slice(this.filtered()));
}
