import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogStore } from '../../academic/catalog.store';
import type { CourseModule } from '../../domain/models';
import { Pagination, TablePage } from '../../shared/ui/pagination';
import { Action } from '../../shared/ui/action';
import { teachingAssignments } from '../../domain/academic-records';
import { ClassesStore } from '../classes/classes.store';

@Component({
  selector: 'app-academic-catalog',
  imports: [Pagination, RouterLink, Action],
  templateUrl: './academic-catalog.html',
  styleUrl: './academic-catalog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcademicCatalog {
  readonly section = inject(ActivatedRoute).snapshot.data['section'];
  private readonly catalog = inject(CatalogStore).catalog;
  private readonly classes = inject(ClassesStore);
  readonly classesByTeacher = computed(() => {
    const result = new Map<string, ReturnType<ClassesStore['accessible']>>();
    for (const group of this.classes.accessible()) {
      for (const { professorId } of teachingAssignments(group)) {
        result.set(professorId, [...(result.get(professorId) ?? []), group]);
      }
    }
    return result;
  });
  lessons(module: CourseModule) {
    const curriculum = module.curriculo ?? [];
    const legacy = module.licoes.flatMap((titulo, index) =>
      curriculum.some((lesson) => lesson.titulo === titulo) ? [] : [{ titulo, numero: index + 1 }],
    );
    return [...curriculum, ...legacy].sort((a, b) => a.numero - b.numero);
  }
  readonly courses = computed(() => this.catalog().cursos);
  readonly coursesByCoordinator = computed(() => {
    const result = new Map<string, ReturnType<typeof this.courses>>();
    for (const course of this.courses()) {
      if (course.coordenadorId) {
        result.set(course.coordenadorId, [...(result.get(course.coordenadorId) ?? []), course]);
      }
    }
    return result;
  });
  readonly people = computed(() => [
    ...this.catalog().professores.map((person) => ({ ...person, role: 'Professor' })),
    ...(this.catalog().coordenadores ?? []).map((person) => ({
      ...person,
      role: 'Coordenação',
      telefone: '',
    })),
  ]);
  readonly courseSearch = signal('');
  readonly peopleSearch = signal('');
  readonly filteredCourses = computed(() => {
    const query = this.courseSearch().trim().toLocaleLowerCase('pt-BR');
    return this.courses().filter((course) =>
      [
        course.nome,
        course.area ?? '',
        ...course.modulos.flatMap((module) => [
          module.nome,
          ...this.lessons(module).map((lesson) => lesson.titulo),
        ]),
      ].some((value) => value.toLocaleLowerCase('pt-BR').includes(query)),
    );
  });
  readonly filteredPeople = computed(() => {
    const query = this.peopleSearch().trim().toLocaleLowerCase('pt-BR');
    return this.people().filter((person) =>
      [person.nome, person.role, person.email ?? ''].some((value) =>
        value.toLocaleLowerCase('pt-BR').includes(query),
      ),
    );
  });
  readonly coursePaging = new TablePage(() => this.filteredCourses().length);
  readonly visibleCourses = computed(() => this.coursePaging.slice(this.filteredCourses()));
  readonly peoplePaging = new TablePage(() => this.filteredPeople().length);
  readonly visiblePeople = computed(() => this.peoplePaging.slice(this.filteredPeople()));
  searchCourses(value: string): void {
    this.courseSearch.set(value);
    this.coursePaging.page.set(1);
  }
  searchPeople(value: string): void {
    this.peopleSearch.set(value);
    this.peoplePaging.page.set(1);
  }
}
