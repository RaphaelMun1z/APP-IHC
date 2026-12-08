import { FieldError } from '../../shared/ui/field-error';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CatalogStore } from '../../academic/catalog.store';
import type { CatalogRegistration as Registration } from '../../core/api/contracts';
import { RequestState } from '../../core/api/request-state';
import { restoreOnReload } from '../../core/navigation/form-draft';
import type { UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { Action } from '../../shared/ui/action';
import { Feedback } from '../../shared/ui/feedback';
import { InputMask } from '../../shared/ui/input-mask';
import { errorMessage } from '../../shared/utils/errors';
import { ClassesStore } from '../classes/classes.store';
import { nextLessonNumber, nextModuleNumber } from './catalog-order';
import { CpfValidator } from '../../shared/ui/cpf-validator';

@Component({
  selector: 'app-catalog-registration',
  imports: [InputMask, Action, Feedback, FieldError, FormsModule, RouterLink, CpfValidator],
  templateUrl: './catalog-registration.html',
  styleUrl: './coordination-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogRegistration implements UnsavedChanges {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly contextual = !!this.route.snapshot.data['kind'];
  readonly backLink = ['professor', 'coordenador'].includes(this.route.snapshot.data['kind'])
    ? '/coordenacao/equipe'
    : '/coordenacao/cursos';
  private readonly injector = inject(Injector);
  private readonly form = viewChild(NgForm);
  private readonly catalogStore = inject(CatalogStore);
  readonly requests = inject(RequestState);
  readonly classes = inject(ClassesStore);
  readonly catalog = this.catalogStore.catalog;
  readonly areas = computed(() =>
    [
      ...new Set([
        'Tecnologia',
        'Gestão',
        'Educação',
        'Saúde',
        'Ciências humanas',
        'Ciências exatas',
        ...this.catalog()
          .cursos.map((course) => course.area?.trim())
          .filter((area): area is string => !!area),
      ]),
    ].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  );
  readonly catalogMessage = signal('');
  readonly catalogError = signal(false);
  readonly isInteger = Number.isInteger;
  readonly nextRegistration = signal<{
    kind: 'modulo' | 'licao';
    courseId: string;
    moduleId: string;
  } | null>(null);
  kind: Registration['tipo'] = this.route.snapshot.data['kind'] ?? 'curso';
  get registrationTitle(): string {
    return (
      {
        curso: 'Novo curso',
        modulo: 'Novo módulo',
        licao: 'Nova lição',
        professor: 'Novo professor',
        coordenador: 'Novo coordenador',
      } as const
    )[this.kind];
  }
  courseId = this.route.snapshot.queryParamMap.get('curso') ?? '';
  moduleId = this.route.snapshot.queryParamMap.get('modulo') ?? '';
  name = '';
  area = '';
  cpf = '';
  email = '';
  phone = '';
  hours: number | null = null;

  constructor() {
    const draft = restoreOnReload(() =>
      this.hasUnsavedChanges()
        ? {
            kind: this.kind,
            courseId: this.courseId,
            moduleId: this.moduleId,
            name: this.name,
            area: this.area,
            cpf: this.cpf,
            email: this.email,
            phone: this.phone,
            hours: this.hours,
          }
        : null,
    );
    if (draft) {
      this.kind = draft.kind;
      this.courseId = draft.courseId;
      this.moduleId = draft.moduleId;
      this.name = draft.name;
      this.area = draft.area;
      this.cpf = draft.cpf;
      this.email = draft.email;
      this.phone = draft.phone;
      this.hours = draft.hours;
      afterNextRender(() => this.form()?.form.markAsDirty());
    }
  }

  hasUnsavedChanges(): boolean {
    return this.form()?.dirty === true;
  }
  changeCourse(courseId: string): void {
    if (courseId !== this.courseId) this.moduleId = '';
    this.courseId = courseId;
  }
  saveChanges(): Promise<boolean> {
    const form = this.form();
    return form ? this.register(form) : Promise.resolve(false);
  }
  continueRegistration(): void {
    const next = this.nextRegistration();
    if (!next) return;
    if (this.contextual) {
      void this.router.navigate(
        ['/coordenacao', next.kind === 'modulo' ? 'modulos' : 'licoes', 'novo'],
        {
          queryParams: {
            curso: next.courseId,
            ...(next.moduleId ? { modulo: next.moduleId } : {}),
          },
        },
      );
      return;
    }
    this.kind = next.kind;
    this.courseId = next.courseId;
    this.moduleId = next.moduleId;
    this.nextRegistration.set(null);
    this.catalogMessage.set('');
    this.form()?.resetForm({ tipo: next.kind, cursoId: next.courseId, moduloId: next.moduleId });
    if (next.moduleId) {
      afterNextRender(
        () => {
          this.moduleId = next.moduleId;
          this.form()?.controls['moduloId']?.setValue(next.moduleId);
        },
        { injector: this.injector },
      );
    }
  }
  async register(form: NgForm): Promise<boolean> {
    if (this.requests.saving()) return false;
    this.catalogMessage.set('');
    form.control.markAllAsTouched();
    if (
      form.invalid ||
      !this.name.trim() ||
      (this.kind === 'curso' && !this.area.trim()) ||
      (this.kind === 'professor' && !this.phone.trim()) ||
      (this.kind === 'curso' && !Number.isInteger(this.hours))
    ) {
      this.catalogError.set(true);
      this.catalogMessage.set(
        'Confira os campos obrigatórios e corrija os valores indicados antes de cadastrar.',
      );
      return false;
    }
    const nome = this.name.trim();
    const cursoId = this.courseId;
    const tipo = this.kind;
    const previousIds = new Set(this.catalog().cursos.map((course) => course.id));
    const previousModules = new Set(
      this.classes.course(cursoId)?.modulos.map((module) => module.id),
    );
    let input: Registration;
    switch (tipo) {
      case 'curso':
        input = { tipo, nome, area: this.area, cargaHorariaTotal: this.hours ?? 0 };
        break;
      case 'modulo':
        input = { tipo, nome, cursoId, numero: nextModuleNumber(this.classes.course(cursoId)) };
        break;
      case 'licao':
        input = {
          tipo,
          cursoId,
          moduloId: this.moduleId,
          titulo: nome,
          numero: nextLessonNumber(
            this.classes.course(cursoId)?.modulos.find((module) => module.id === this.moduleId),
          ),
        };
        break;
      case 'professor':
        input = { tipo, nome, cpf: this.cpf, email: this.email, telefone: this.phone };
        break;
      case 'coordenador':
        input = { tipo, nome, cpf: this.cpf, email: this.email };
    }
    try {
      await this.catalogStore.register(input);
      const newCourse =
        tipo === 'curso'
          ? this.catalog().cursos.find((course) => !previousIds.has(course.id))
          : undefined;
      const newModule =
        tipo === 'modulo'
          ? this.classes.course(cursoId)?.modulos.find((module) => !previousModules.has(module.id))
          : undefined;
      this.nextRegistration.set(
        newCourse
          ? { kind: 'modulo', courseId: newCourse.id, moduleId: '' }
          : newModule
            ? { kind: 'licao', courseId: cursoId, moduleId: newModule.id }
            : null,
      );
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
}
