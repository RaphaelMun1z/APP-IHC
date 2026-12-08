import { Pagination, TablePage } from '../../shared/ui/pagination';
import { PersonAvatar } from '../../shared/ui/person-avatar';
import { DataTable } from '../../shared/ui/data-table';
import { FilterPanel } from '../../shared/ui/filter-panel';
import { Action } from '../../shared/ui/action';
import { contextParam, navigationUrl } from '../../core/navigation/context';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { AttendanceDay, AttendanceMark } from '../../domain/models';
import { ClassesStore } from '../classes/classes.store';
import { AttendanceStore } from './attendance.store';
import { attendanceColumns, nextAttendance } from './attendance-calendar';
import { attendanceChanges, attendanceMark } from './attendance-draft';
import { Feedback } from '../../shared/ui/feedback';
import { errorMessage } from '../../shared/utils/errors';
import { formatDate, isDate, localDate } from '../../shared/utils/dates';
import { confirmUnsavedChanges } from '../../core/navigation/unsaved-changes';
import type { UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { LessonsStore } from '../lessons/lessons.store';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog.service';
import { Tooltip } from '../../shared/ui/tooltip';
import { restoreOnReload } from '../../core/navigation/form-draft';
import { RequestState } from '../../core/api/request-state';
import { classMeetings } from '../../domain/academic-records';
import { Modal } from '../../shared/ui/modal';
import { FormControl } from '@angular/forms';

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
    RouterLink,
    Feedback,
    Modal,
  ],
  templateUrl: './attendance.html',
  styleUrl: './attendance.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Attendance implements UnsavedChanges {
  private readonly confirm = inject(ConfirmDialogService);
  readonly requests = inject(RequestState);
  readonly classes = inject(ClassesStore);
  private readonly store = inject(AttendanceStore);
  private readonly lessons = inject(LessonsStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly filtersOpen = this.router.currentNavigation()?.extras.info === 'attendance-filters';
  private readonly params = this.route.snapshot.queryParamMap;
  private readonly lessonRoute = this.route.snapshot.pathFromRoot.find(
    (node) => node.routeConfig?.path === 'registros/:id',
  );
  readonly lessonContext = !!this.lessonRoute;
  readonly fixedClass = this.route.snapshot.pathFromRoot.some((node) => node.paramMap.has('turma'));
  private readonly contextClass = contextParam(this.route.snapshot, 'turma');
  private readonly selectedLesson = this.lessons.get(this.lessonRoute?.paramMap.get('id') ?? '');
  readonly selectedLessonDate = this.selectedLesson?.data ?? '';
  private readonly initialDate = this.selectedLessonDate || this.params.get('data');
  private readonly date =
    this.initialDate && isDate(this.initialDate)
      ? new Date(`${this.initialDate}T12:00:00`)
      : new Date();
  private readonly defaultClass =
    this.classes.active()[0]?.id ?? this.classes.accessible()[0]?.id ?? '';
  private readonly initialClass =
    this.contextClass && this.classes.get(this.contextClass)
      ? this.contextClass
      : this.defaultClass;
  readonly form = inject(FormBuilder).nonNullable.group({
    turmaId: this.initialClass,
    year: this.date.getFullYear(),
    month: this.date.getMonth() + 1,
  });
  private readonly period = this.form.getRawValue();
  readonly group = computed(() => this.classes.get(this.period.turmaId));
  readonly roster = computed(() => this.classes.roster(this.period.turmaId));
  private readonly savedCalls = computed(() => this.store.records()[this.period.turmaId] ?? {});
  private readonly lessonDates = computed(() => {
    const { turmaId, year, month } = this.period;
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
    return new Set(
      this.lessons
        .records()
        .filter((lesson) => lesson.turmaId === turmaId && lesson.data.startsWith(monthPrefix))
        .map(({ data }) => data),
    );
  });
  private readonly monthColumns = computed(() => {
    const { year, month } = this.period;
    const group = this.group();
    return attendanceColumns(
      year,
      month,
      group ? classMeetings(group).map(({ dia }) => dia) : [],
      this.lessonDates(),
    );
  });
  readonly columns = computed(() =>
    this.lessonContext
      ? this.monthColumns().filter((column) => column.date === this.selectedLessonDate)
      : this.monthColumns(),
  );
  readonly monthLink = ['/turmas', this.period.turmaId, 'frequencia'];
  readonly monthQuery = { data: this.selectedLessonDate, retorno: navigationUrl(this.router) };
  readonly formatDate = formatDate;
  readonly todayWithoutLesson = computed(() => {
    const today = new Date();
    const { year, month } = this.period;
    return (
      year === today.getFullYear() &&
      month === today.getMonth() + 1 &&
      !this.lessonDates().has(localDate(today))
    );
  });
  readonly monthLabel = computed(() =>
    new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(
      new Date(this.period.year, this.period.month - 1, 1),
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
  private readonly changes = computed(() => attendanceChanges(this.savedCalls(), this.draft()));
  readonly dirty = computed(() => Object.keys(this.changes()).length > 0);
  readonly message = signal('');
  readonly isError = signal(false);
  readonly justificationTarget = signal<{ studentId: string; name: string; date: string } | null>(
    null,
  );
  readonly justificationText = new FormControl('', { nonNullable: true });
  constructor() {
    const draft = restoreOnReload(() =>
      this.dirty()
        ? {
            marks: this.draft(),
            editing: [...this.unlockedDates()],
          }
        : null,
    );
    if (draft) {
      this.draft.set(
        Object.fromEntries(
          Object.entries(draft.marks ?? {}).filter(([date]) => this.lessonDates().has(date)),
        ),
      );
      this.unlockedDates.set(new Set((draft.editing ?? []).filter((date) => this.canUnlock(date))));
    }
  }
  hasUnsavedChanges(): boolean {
    return this.dirty();
  }
  async search(keepFiltersOpen = true): Promise<void> {
    const filters = this.form.getRawValue();
    const active = this.period;
    if (
      filters.turmaId === active.turmaId &&
      filters.year === active.year &&
      filters.month === active.month
    )
      return;
    if (
      this.requests.saving() ||
      !(await confirmUnsavedChanges(this, this.confirm, {
        saveLabel: 'Salvar e aplicar',
        discardLabel: 'Aplicar sem salvar',
        description:
          'As marcações pendentes deste período serão perdidas se você aplicar os filtros sem salvar.',
      }))
    ) {
      this.form.reset(active);
      return;
    }

    this.draft.set({});
    await this.router.navigate([], {
      relativeTo: this.route,
      info: keepFiltersOpen ? 'attendance-filters' : undefined,
      queryParams: {
        data: `${filters.year}-${String(filters.month).padStart(2, '0')}-01`,
        ...(this.fixedClass ? {} : { turma: filters.turmaId }),
      },
      queryParamsHandling: 'merge',
    });
  }
  mark(studentId: string, date: string): AttendanceMark {
    return attendanceMark(this.savedCalls(), this.draft(), date, studentId);
  }
  cycle(studentId: string, date: string): void {
    if (!this.group()?.ativa || !this.canEdit(date) || this.requests.saving()) return;
    const mark = nextAttendance(this.mark(studentId, date));
    this.draft.update((draft) => ({
      ...draft,
      [date]: { ...draft[date], [studentId]: mark },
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
    return mark === 'presente'
      ? 'Presente'
      : mark === 'falta'
        ? 'Falta'
        : mark
          ? 'Falta justificada'
          : 'Sem registro';
  }
  openJustification(studentId: string, name: string, date: string): void {
    const mark = this.mark(studentId, date);
    this.justificationText.setValue(typeof mark === 'object' && mark ? mark.justificativa : '');
    this.justificationTarget.set({ studentId, name, date });
  }
  saveJustification(): void {
    const target = this.justificationTarget();
    if (!target || !this.group()?.ativa || !this.canEdit(target.date) || this.requests.saving())
      return;
    const text = this.justificationText.value.trim();
    this.draft.update((draft) => ({
      ...draft,
      [target.date]: {
        ...draft[target.date],
        [target.studentId]: text ? { status: 'falta', justificativa: text } : 'falta',
      },
    }));
    this.justificationTarget.set(null);
    this.message.set('');
  }
  readonly absenceCounts = computed(() => {
    const counts: Record<string, number> = {};
    const saved = this.savedCalls();
    const draft = this.draft();
    for (const { date } of this.monthColumns()) {
      for (const [studentId, mark] of Object.entries({ ...saved[date], ...draft[date] })) {
        if (mark === 'falta' || (mark !== null && typeof mark === 'object'))
          counts[studentId] = (counts[studentId] ?? 0) + 1;
      }
    }
    return counts;
  });
  async saveChanges(): Promise<boolean> {
    if (this.requests.saving() || !this.dirty() || !this.group()?.ativa) return false;
    this.message.set('');
    const changes = this.changes();
    if (Object.keys(changes).some((date) => !this.lessonDates().has(date))) {
      this.isError.set(true);
      this.message.set('A chamada deve corresponder a uma aula cadastrada para esta turma.');
      return false;
    }
    try {
      await this.store.saveMonth(this.period.turmaId, changes);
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

  readonly paging = new TablePage(() => this.roster().length);
  readonly visibleRows = computed(() => this.paging.slice(this.roster()));
  readonly chips = computed(() => [
    ...(this.period.year !== new Date().getFullYear() ||
    this.period.month !== new Date().getMonth() + 1
      ? [{ key: 'period', label: 'Período', value: this.monthLabel() }]
      : []),
    ...(!this.fixedClass && this.period.turmaId !== this.defaultClass
      ? [{ key: 'turma', label: 'Turma', value: this.group()?.nome ?? 'Turma' }]
      : []),
  ]);
  resetFilters(): void {
    this.form.patchValue({
      turmaId: this.fixedClass ? this.initialClass : this.defaultClass,
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
    });
    void this.search(false);
  }
  removeFilter(key: string): void {
    if (key === 'turma') this.form.controls.turmaId.setValue(this.defaultClass);
    else {
      this.form.patchValue({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 });
    }
    void this.search(false);
  }
}
