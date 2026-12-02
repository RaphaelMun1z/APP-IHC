import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { lessonDurationMinutes } from '../../core/data/academic-records';
import { DataTable } from '../../shared/ui/data-table';
import { Pagination, TablePage } from '../../shared/ui/pagination';
import { formatDate, localDate } from '../../shared/utils/dates';
import { ClassesStore } from '../classes/classes.store';
import { AttendanceStore } from '../attendance/attendance.store';
import { LessonsStore } from '../lessons/lessons.store';

@Component({
  selector: 'app-monthly-time',
  imports: [DataTable, Pagination],
  templateUrl: './monthly-time.html',
  styleUrl: './monthly-time.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthlyTime {
  private readonly auth = inject(AuthService);
  private readonly classes = inject(ClassesStore);
  private readonly lessons = inject(LessonsStore);
  private readonly attendance = inject(AttendanceStore);
  private readonly today = localDate();
  private readonly currentPeriod = this.today.slice(0, 7);
  private readonly monthFormat = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  });
  readonly isProfessor = computed(() => this.auth.user()?.perfil === 'professor');
  readonly selectedPeriod = signal(this.currentPeriod);
  readonly selectedTeacher = signal('');
  readonly formatDate = formatDate;

  private readonly taughtLessons = computed(() => {
    const user = this.auth.user();
    const attendance = this.attendance.records();
    return this.lessons
      .records()
      .filter(
        (lesson) =>
          lesson.data <= this.today &&
          (user?.perfil === 'coordenacao' || lesson.professorId === user?.id) &&
          Object.values(attendance[lesson.turmaId]?.[lesson.data] ?? {}).some(
            (mark) => mark === 'presente' || mark === 'falta',
          ),
      );
  });
  readonly periods = computed(() => {
    const year = this.currentPeriod.slice(0, 4);
    const month = Number(this.currentPeriod.slice(5));
    const periods = new Set(
      Array.from({ length: month }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`),
    );
    for (const lesson of this.taughtLessons()) periods.add(lesson.data.slice(0, 7));
    return [...periods].sort().reverse();
  });
  private readonly periodRows = computed(() => {
    const period = this.selectedPeriod();
    const teachers = this.classes.teachers;
    return this.taughtLessons()
      .filter((lesson) => lesson.data.slice(0, 7) === period)
      .sort((a, b) => b.data.localeCompare(a.data) || a.turmaId.localeCompare(b.turmaId))
      .map((lesson) => {
        const group = this.classes.get(lesson.turmaId);
        return {
          lesson,
          group: group?.nome ?? lesson.turmaId,
          teacher: teachers.find(({ id }) => id === lesson.professorId)?.nome ?? lesson.professorId,
          minutes:
            lesson.duracaoMinutos ?? (group ? lessonDurationMinutes(group, lesson.data) : null),
        };
      });
  });
  readonly teachersInPeriod = computed(() =>
    [
      ...new Map(this.periodRows().map(({ lesson, teacher }) => [lesson.professorId, teacher])),
    ].sort(([, a], [, b]) => a.localeCompare(b, 'pt-BR')),
  );
  readonly rows = computed(() => {
    const teacher = this.selectedTeacher();
    return this.periodRows().filter(({ lesson }) => !teacher || lesson.professorId === teacher);
  });
  readonly totalMinutes = computed(() =>
    this.rows().reduce((total, row) => total + (row.minutes ?? 0), 0),
  );
  readonly hasMissingDuration = computed(() => this.rows().some((row) => row.minutes === null));
  readonly paging = new TablePage(() => this.rows().length);
  readonly visibleRows = computed(() => this.paging.slice(this.rows()));

  selectPeriod(period: string): void {
    this.selectedPeriod.set(period);
    this.selectTeacher('');
  }

  selectTeacher(teacher: string): void {
    this.selectedTeacher.set(teacher);
    this.paging.page.set(1);
  }

  formatPeriod(period: string): string {
    return this.monthFormat.format(new Date(`${period}-01T12:00:00`));
  }

  formatDuration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    if (!hours && remainder) return `${remainder} min`;
    return remainder ? `${hours} h ${remainder} min` : `${hours} h`;
  }
}
