import { Pagination, TablePage } from '../../shared/ui/pagination';
import { PersonAvatar } from '../../shared/ui/person-avatar';
import { DataTable } from '../../shared/ui/data-table';
import { FilterPanel } from '../../shared/ui/filter-panel';
import { Action } from '../../shared/ui/action';
import { contextParam, returnTo } from '../../core/navigation/context';
import { ClassNavigationState } from '../../core/navigation/class-navigation-state';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type { AttendanceDay, AttendanceMark } from '../../core/models/domain';
import { ClassesStore } from '../classes/classes.store';
import { AttendanceStore, attendanceColumns, nextAttendance } from './attendance.store';
import { Feedback } from '../../shared/ui/feedback';
import { errorMessage } from '../../shared/utils/errors';
import { formatDate, isDate, localDate } from '../../shared/utils/dates';
import { confirmUnsavedChanges } from '../../core/navigation/unsaved-changes';
import type { UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { LessonsStore } from '../lessons/lessons.store';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog';
import { Tooltip } from '../../shared/ui/tooltip';
import { restoreOnReload } from '../../core/navigation/form-draft';
import { RequestState } from '../../core/api/request-state';
import { classMeetings } from '../../core/data/academic-records';

@Component({
  selector: 'app-attendance',
  imports: [
    Tooltip,
    Pagination,
    PersonAvatar,
    DataTable,
    FilterPanel,
    Action,
    ReactiveFormsModule,
    Feedback,
  ],
  templateUrl: './attendance.html',
  styleUrl: './attendance.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Attendance implements UnsavedChanges {
  private readonly confirm = inject(ConfirmDialogService);
  readonly requests = inject(RequestState);
  private readonly navigationState = inject(ClassNavigationState);
  readonly classes = inject(ClassesStore);
  private readonly store = inject(AttendanceStore);
  private readonly lessons = inject(LessonsStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = this.route.snapshot.queryParamMap;
  private readonly lessonRoute = this.route.pathFromRoot.find(
    (node) => node.routeConfig?.path === 'registros/:id',
  );
  private readonly classRoute = this.route.pathFromRoot.find((node) => node.snapshot.paramMap.has('turma'));
  private readonly lessonParams = this.lessonRoute && toSignal(this.lessonRoute.paramMap);
  private readonly classParams = this.classRoute && toSignal(this.classRoute.paramMap);
  readonly lessonContext = !!this.lessonRoute;
  readonly fixedClass = this.route.snapshot.pathFromRoot.some((node) => node.paramMap.has('turma'));
  readonly contextClass = contextParam(this.route.snapshot, 'turma');
  private readonly selectedLesson = computed(() => {
    const id = this.lessonParams?.()?.get('id');
    if (!id) return undefined;
    const classId = this.classParams?.()?.get('turma');
    return this.lessons.records().find((lesson) => lesson.id === id && lesson.turmaId === classId);
  });
  readonly selectedLessonDate = computed(() => this.selectedLesson()?.data ?? '');
  readonly back = returnTo(
    this.route.snapshot,
    this.contextClass ? `/turmas/${this.contextClass}/visao-geral` : '/turmas',
  );
  private readonly initialDate = this.selectedLessonDate() || this.params.get('data');
  private readonly date =
    this.initialDate && isDate(this.initialDate)
      ? new Date(`${this.initialDate}T12:00:00`)
      : new Date();
  readonly form = inject(FormBuilder).nonNullable.group({
    turmaId: this.contextClass ?? this.classes.active()[0]?.id ?? '',
    year: this.date.getFullYear(),
    month: this.date.getMonth() + 1,
  });
  readonly applied = signal(this.form.getRawValue());
  private readonly period = computed(() => {
    const lesson = this.selectedLesson();
    if (!lesson) {
      const applied = this.applied();
      return { ...applied, turmaId: this.classParams?.()?.get('turma') ?? applied.turmaId };
    }
    const [year, month] = lesson.data.split('-').map(Number);
    return { turmaId: lesson.turmaId, year, month };
  });
  readonly group = computed(() => this.classes.get(this.period().turmaId));
  readonly roster = computed(() => this.classes.roster(this.period().turmaId));
  private readonly savedCalls = computed(() => this.store.records()[this.period().turmaId] ?? {});
  private readonly lessonDates = computed(() => {
    const { turmaId, year, month } = this.period();
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
    return new Set(
      this.lessons.records()
        .filter((lesson) => lesson.turmaId === turmaId && lesson.data.startsWith(monthPrefix))
        .map(({ data }) => data),
    );
  });
  readonly columns = computed(() => {
    const { year, month } = this.period();
    const group = this.group();
    return attendanceColumns(
      year,
      month,
      group ? classMeetings(group).map(({ dia }) => dia) : [],
      this.lessonDates(),
    );
  });
  readonly formatDate = formatDate;
  readonly todayWithoutLesson = computed(() => {
    const today = new Date();
    const { year, month } = this.period();
    return year === today.getFullYear() && month === today.getMonth() + 1 &&
      !this.lessonDates().has(localDate(today));
  });
  readonly monthLabel = computed(() =>
    new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(
      new Date(this.period().year, this.period().month - 1, 1),
    ),
  );
  readonly months = Array.from({ length: 12 }, (_, index) => ({
    value: index + 1,
    label: new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(2026, index, 1)),
  }));
  readonly years = computed(() =>
    [
      ...new Set([
        new Date().getFullYear(),
        new Date().getFullYear() - 1,
        this.date.getFullYear(),
        ...this.lessons.records().map(({ data }) => Number(data.slice(0, 4))),
        ...Object.values(this.store.records()).flatMap((dates) =>
          Object.keys(dates).map((date) => Number(date.slice(0, 4))),
        ),
      ]),
    ].sort((a, b) => b - a),
  );
  readonly draft = signal<Readonly<Record<string, AttendanceDay>>>({});
  readonly unlockedDates = signal<ReadonlySet<string>>(new Set());
  private readonly changes = computed(() => {
    const saved = this.savedCalls();
    return Object.fromEntries(
      Object.entries(this.draft()).flatMap(([date, day]) => {
        const marks = Object.entries(day).filter(
          ([studentId, mark]) => mark !== (saved?.[date]?.[studentId] ?? null),
        );
        return marks.length ? [[date, Object.fromEntries(marks)]] : [];
      }),
    );
  });
  readonly dirty = computed(() => Object.keys(this.changes()).length > 0);
  readonly message = signal('');
  readonly isError = signal(false);
  constructor() {
    const draft = restoreOnReload(() => this.dirty() || this.form.dirty ? {
      filters: this.form.getRawValue(), applied: this.applied(), marks: this.draft(),
      editing: [...this.unlockedDates()], dirty: this.dirty(),
    } : null);
    if (draft) {
      if (!this.lessonContext) {
        this.form.patchValue(draft.filters);
        this.applied.set(draft.applied);
        if (!draft.dirty) this.form.markAsDirty();
      }
      this.draft.set(Object.fromEntries(
        Object.entries(draft.marks).filter(([date]) => this.lessonDates().has(date)),
      ));
      this.unlockedDates.set(new Set(draft.editing.filter((date) => this.canUnlock(date))));
    }
    if (this.fixedClass) {
      let previousClass = this.period().turmaId;
      let previousLesson = this.selectedLesson();
      effect(() => {
        const classId = this.period().turmaId;
        const lesson = this.selectedLesson();
        if (classId === previousClass && lesson === previousLesson) return;
        previousClass = classId;
        previousLesson = lesson;
        this.draft.set({});
        this.unlockedDates.set(new Set());
        this.paging.page.set(1);
        this.message.set('');
        untracked(() => this.rememberPeriod());
      });
    }
    this.rememberPeriod();
  }
  private rememberPeriod(): void {
    const { turmaId, year, month } = this.period();
    if (this.fixedClass)
      this.navigationState.remember(
        turmaId,
        'frequencia',
        `${year}-${String(month).padStart(2, '0')}-01`,
      );
  }
  hasUnsavedChanges(): boolean {
    return this.dirty();
  }
  async search(): Promise<void> {
    const filters = this.form.getRawValue();
    const active = this.applied();
    if (filters.turmaId === active.turmaId && filters.year === active.year && filters.month === active.month)
      return;
    if (
      this.requests.saving() ||
      !(await confirmUnsavedChanges(this, this.confirm, {
        saveLabel: 'Salvar e aplicar filtros',
        discardLabel: 'Aplicar filtros sem salvar',
      }))
    ) {
      this.form.reset(active);
      return;
    }
    this.form.reset(filters);
    this.applied.set(filters);
    this.paging.page.set(1);
    this.rememberPeriod();
    this.draft.set({});
    this.unlockedDates.set(new Set());
    this.message.set('');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        data: `${this.applied().year}-${String(this.applied().month).padStart(2, '0')}-01`,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  mark(studentId: string, date: string): AttendanceMark {
    return (
      this.draft()[date]?.[studentId] ??
      (Object.hasOwn(this.draft()[date] ?? {}, studentId)
        ? null
        : (this.savedCalls()[date]?.[studentId] ?? null))
    );
  }
  cycle(studentId: string, date: string): void {
    if (!this.group()?.ativa || !this.canEdit(date) || this.requests.saving()) return;
    const day = Object.fromEntries(
      this.roster().map((student) => [student.id, this.mark(student.id, date)]),
    );
    this.draft.update((draft) => ({
      ...draft,
      [date]: { ...day, [studentId]: nextAttendance(this.mark(studentId, date)) },
    }));
    this.message.set('');
  }
  hasLesson(date: string): boolean {
    return this.lessonDates().has(date);
  }
  canEdit(date: string): boolean {
    return this.hasLesson(date) && (date === localDate() || this.unlockedDates().has(date));
  }
  canUnlock(date: string): boolean {
    return date !== localDate() && this.hasLesson(date);
  }
  toggleDateEdit(date: string): void {
    if (!this.canUnlock(date) || !this.group()?.ativa || this.requests.saving()) return;
    this.unlockedDates.update((dates) => {
      const next = new Set(dates);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }
  label(mark: AttendanceMark): string {
    return mark === 'presente' ? 'Presente' : mark === 'falta' ? 'Falta' : 'Sem registro';
  }
  summary(studentId: string): string {
    const marks = this.columns().map((column) => this.mark(studentId, column.date));
    return String(marks.filter((mark) => mark === 'falta').length);
  }
  async saveChanges(): Promise<boolean> {
    if (this.requests.saving() || !this.dirty() || !this.group()?.ativa) return false;
    const changes = this.changes();
    if (Object.keys(changes).some((date) => !this.lessonDates().has(date))) {
      this.isError.set(true);
      this.message.set('A chamada deve corresponder a uma aula cadastrada para esta turma.');
      return false;
    }
    try {
      await this.store.saveMonth(this.period().turmaId, changes);
      this.draft.set({});
      this.unlockedDates.set(new Set());
      this.isError.set(false);
      this.message.set('Chamada salva.');
      return true;
    } catch (error: unknown) {
      this.isError.set(true);
      this.message.set(errorMessage(error));
      return false;
    }
  }
  readonly backLink = inject(Router).parseUrl(this.back);

  readonly paging = new TablePage(() => this.roster().length);
  readonly visibleRows = computed(() => this.paging.slice(this.roster()));
  readonly chips = computed(() => [
    ...(this.applied().year !== new Date().getFullYear() ||
    this.applied().month !== new Date().getMonth() + 1
      ? [{ key: 'period', label: 'Período', value: this.monthLabel() }]
      : []),
    ...(!this.fixedClass &&
    this.applied().turmaId !== (this.contextClass ?? this.classes.active()[0]?.id ?? '')
      ? [{ key: 'turma', label: 'Turma', value: this.group()?.nome ?? 'Turma' }]
      : []),
  ]);
  resetFilters(): void {
    this.form.patchValue({
      turmaId: this.contextClass ?? this.classes.active()[0]?.id ?? '',
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
    });
    this.search();
  }
  removeFilter(key: string): void {
    if (key === 'turma')
      this.form.controls.turmaId.setValue(this.contextClass ?? this.classes.active()[0]?.id ?? '');
    else {
      this.form.patchValue({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 });
    }
    this.search();
  }
}
