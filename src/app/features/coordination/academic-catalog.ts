import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
  afterNextRender,
} from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { CatalogApi } from '../../core/api/catalog.api';
import type { CatalogRegistration } from '../../core/api/contracts';
import { DataState } from '../../core/api/data-state';
import { RequestState } from '../../core/api/request-state';
import { teachingAssignments } from '../../core/data/academic-records';
import { ListHeader } from '../../shared/ui/list-header';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog';
import type { CourseModule } from '../../core/models/domain';
import { InputMask } from '../../shared/ui/input-mask';
import { Action } from '../../shared/ui/action';
import { Feedback } from '../../shared/ui/feedback';
import { errorMessage, toggleValue } from '../../shared/utils/errors';
import { ClassesStore } from '../classes/classes.store';
import { restoreOnReload } from '../../core/navigation/form-draft';
import { confirmUnsavedChanges, type UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { Pagination, TablePage } from '../../shared/ui/pagination';

@Component({
  selector: 'app-academic-catalog',
  imports: [InputMask, Action, Feedback, FormsModule, RouterLink, RouterLinkActive, ListHeader, Pagination],
  templateUrl: './academic-catalog.html',
  styleUrl: './academic-catalog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcademicCatalog implements UnsavedChanges {
  readonly tabs = [
    { path: '/coordenacao', label: 'Catálogo' },
    { path: '/coordenacao/cadastros', label: 'Cadastros' },
    { path: '/coordenacao/vinculos', label: 'Vínculos' },
  ];
  readonly view = inject(ActivatedRoute).snapshot.data['view'] as string;
  private readonly form = viewChild(NgForm);
  private readonly dialog = inject(ConfirmDialogService);
  lessons(module: CourseModule) {
    const curriculum = module.curriculo ?? [];
    const legacy = module.licoes.flatMap((titulo, index) =>
      curriculum.some((lesson) => lesson.titulo === titulo) ? [] : [{ titulo, numero: index + 1 }],
    );
    return [...curriculum, ...legacy].sort((a, b) => a.numero - b.numero);
  }
  readonly courses = computed(() => this.catalog().cursos);
  readonly people = computed(() =>
    [
      ...this.catalog().professores.map((person) => ({ ...person, role: 'Professor' })),
      ...(this.catalog().coordenadores ?? []).map((person) => ({
        ...person,
        role: 'Coordenação',
        telefone: '',
      })),
    ],
  );
  readonly coursePaging = new TablePage(() => this.courses().length);
  readonly visibleCourses = computed(() => this.coursePaging.slice(this.courses()));
  readonly peoplePaging = new TablePage(() => this.people().length);
  readonly visiblePeople = computed(() => this.peoplePaging.slice(this.people()));
  readonly assignmentDirty = computed(() => {
    const group = this.group();
    if (!group) return false;
    const ids = teachingAssignments(group).map((row) => row.professorId);
    return ids.length !== this.selected().length || ids.some((id) => !this.selected().includes(id));
  });
  hasUnsavedChanges(): boolean {
    return !!this.form()?.dirty || this.assignmentDirty();
  }
  saveChanges(): Promise<boolean> {
    const form = this.form();
    return form ? this.register(form) : this.saveTeachers();
  }
  async changeClass(event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const id = select.value;
    if (this.assignmentDirty()) {
      select.value = this.classId();
      if (
        this.requests.saving() ||
        !(await confirmUnsavedChanges(this, this.dialog, {
          saveLabel: 'Salvar e trocar de turma',
          discardLabel: 'Trocar de turma sem salvar',
        }))
      )
        return;
    }
    select.value = id;
    this.selectClass(id);
  }
  private readonly state = inject(DataState);
  private readonly api = inject(CatalogApi);
  readonly requests = inject(RequestState);
  readonly classes = inject(ClassesStore);
  readonly catalog = this.state.catalog;
  readonly classId = signal('');
  readonly group = computed(() => this.classes.get(this.classId()));
  readonly selected = signal<readonly string[]>([]);
  readonly catalogMessage = signal('');
  readonly catalogError = signal(false);
  readonly assignmentMessage = signal('');
  readonly assignmentError = signal(false);
  kind: CatalogRegistration['tipo'] = 'curso';
  courseId = '';
  moduleId = '';
  name = '';
  area = '';
  cpf = '';
  email = '';
  phone = '';
  number: number | null = null;
  hours: number | null = null;

  constructor() {
    const draft = restoreOnReload(() => this.hasUnsavedChanges() ? {
      kind: this.kind, courseId: this.courseId, moduleId: this.moduleId, name: this.name,
      area: this.area, cpf: this.cpf, email: this.email, phone: this.phone,
      number: this.number, hours: this.hours, classId: this.classId(), selected: this.selected(),
    } : null);
    if (draft) {
      this.kind = draft.kind;
      this.courseId = draft.courseId;
      this.moduleId = draft.moduleId;
      this.name = draft.name;
      this.area = draft.area;
      this.cpf = draft.cpf;
      this.email = draft.email;
      this.phone = draft.phone;
      this.number = draft.number;
      this.hours = draft.hours;
      this.classId.set(draft.classId);
      this.selected.set(draft.selected);
      if (this.view === 'cadastros') afterNextRender(() => this.form()?.form.markAsDirty());
    }
  }

  async register(form: NgForm): Promise<boolean> {
    if (this.requests.saving()) return false;
    form.control.markAllAsTouched();
    if (form.invalid || !this.name.trim() || (this.kind === 'curso' && !this.area.trim()) ||
        (this.kind === 'professor' && !this.phone.trim()) ||
        ((this.kind === 'modulo' || this.kind === 'licao') && !Number.isInteger(this.number)) ||
        (this.kind === 'curso' && !Number.isInteger(this.hours))) {
      this.catalogError.set(true);
      this.catalogMessage.set('Confira os campos obrigatórios e os valores informados. O CPF deve ter 11 dígitos e os números devem ser inteiros.');
      return false;
    }
    const nome = this.name.trim();
    const cursoId = this.courseId;
    const numero = this.number ?? 0;
    const tipo = this.kind;
    let input: CatalogRegistration;
    switch (tipo) {
      case 'curso':
        input = { tipo, nome, area: this.area, cargaHorariaTotal: this.hours ?? 0 };
        break;
      case 'modulo':
        input = { tipo, nome, cursoId, numero };
        break;
      case 'licao':
        input = { tipo, cursoId, moduloId: this.moduleId, titulo: nome, numero };
        break;
      case 'professor':
        input = { tipo, nome, cpf: this.cpf, email: this.email, telefone: this.phone };
        break;
      case 'coordenador':
        input = { tipo, nome, cpf: this.cpf, email: this.email };
    }
    try {
      this.state.catalog.set(await this.requests.mutate(this.api.register(input)));
      form.resetForm({ tipo, cursoId, moduloId: this.moduleId });
      this.catalogError.set(false);
      this.catalogMessage.set('Cadastro salvo.');
      return true;
    } catch (error: unknown) {
      this.catalogError.set(true);
      this.catalogMessage.set(errorMessage(error));
      return false;
    }
  }

  selectClass(id: string): void {
    this.classId.set(id);
    const group = this.group();
    this.selected.set(
      group ? teachingAssignments(group).map(({ professorId }) => professorId) : [],
    );
    this.assignmentMessage.set('');
  }

  toggle(id: string): void {
    this.assignmentMessage.set('');
    this.selected.update((ids) => toggleValue(ids, id));
  }

  async saveTeachers(): Promise<boolean> {
    if (this.requests.saving() || !this.assignmentDirty()) return false;
    if (!this.selected().length) {
      this.assignmentError.set(true);
      this.assignmentMessage.set('Selecione pelo menos um professor para salvar os vínculos.');
      return false;
    }
    try {
      await this.classes.assignTeachers(this.classId(), this.selected());
      this.assignmentError.set(false);
      this.assignmentMessage.set('Vínculos salvos.');
      return true;
    } catch (error: unknown) {
      this.assignmentError.set(true);
      this.assignmentMessage.set(errorMessage(error));
      return false;
    }
  }
}
