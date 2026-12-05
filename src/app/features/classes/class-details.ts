import { OverviewCard } from '../../shared/ui/overview-card';
import { Action } from '../../shared/ui/action';
import { ListHeader } from '../../shared/ui/list-header';
import { PersonAvatar } from '../../shared/ui/person-avatar';
import { Badge } from '../../shared/ui/badge';
import { navigationUrl } from '../../core/navigation/context';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { HistoryStore } from '../history/history.store';
import { ClassesStore } from './classes.store';
import { contextParam } from '../../core/navigation/context';
import { formatDate } from '../../shared/utils/dates';
import { classMeetings, isLessonTaught, teachingAssignments } from '../../core/data/academic-records';
import { Feedback } from '../../shared/ui/feedback';
import { errorMessage } from '../../shared/utils/errors';
import { AttendanceStore } from '../attendance/attendance.store';
import { DataTable } from '../../shared/ui/data-table';
import { Pagination, TablePage } from '../../shared/ui/pagination';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog';
import { Tooltip } from '../../shared/ui/tooltip';

@Component({
  selector: 'app-class-details',
  imports: [
    OverviewCard,
    Tooltip,
    Action,
    Badge,
    DataTable,
    ListHeader,
    PersonAvatar,
    RouterLink,
    Feedback,
    Pagination,
  ],
  styleUrl: './class-details.scss',
  templateUrl: './class-details.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassDetails {
  readonly classes = inject(ClassesStore);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly attendance = inject(AttendanceStore);
  private readonly history = inject(HistoryStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly parentParams = toSignal(this.route.parent!.paramMap, {
    initialValue: this.route.parent!.snapshot.paramMap,
  });
  readonly group = computed(() =>
    this.classes.get(
      this.parentParams().get('turma') ?? contextParam(this.route.snapshot, 'turma') ?? '',
    ),
  );
  readonly meetings = computed(() => {
    const group = this.group();
    return group ? classMeetings(group) : [];
  });
  readonly students = computed(() => {
    const group = this.group();
    return group ? this.classes.roster(group.id) : [];
  });
  readonly studentPaging = new TablePage(() => this.students().length);
  readonly visibleStudents = computed(() => this.studentPaging.slice(this.students()));
  readonly section = this.route.snapshot.data['section'] as string;
  readonly lessons = computed(() =>
    this.history
      .records()
      .filter((item) => item.turmaId === this.group()?.id && item.tipo === 'aula'),
  );
  readonly lessonPaging = new TablePage(() => this.lessons().length);
  readonly visibleLessons = computed(() => {
    const attendance = this.attendance.records();
    return this.lessonPaging.slice(this.lessons()).map((lesson) => ({
      ...lesson,
      taught: isLessonTaught(lesson, attendance),
    }));
  });
  readonly teachers = computed(() => {
    const group = this.group();
    const ids = group ? teachingAssignments(group).map(({ professorId }) => professorId) : [];
    return this.classes.teachers.filter((teacher) => ids.includes(teacher.id));
  });
  absences(classId: string, studentId: string): number {
    return Object.values(this.attendance.records()[classId] ?? {}).filter(
      (day) => day[studentId] === 'falta',
    ).length;
  }
  get currentUrl(): string {
    return navigationUrl(this.router);
  }
  private readonly weekdays = [
    'domingo',
    'segunda-feira',
    'terça-feira',
    'quarta-feira',
    'quinta-feira',
    'sexta-feira',
    'sábado',
  ];
  readonly dayLabel = (day: number): string => {
    const label = this.weekdays[day] ?? '';
    return label ? label[0].toLocaleUpperCase('pt-BR') + label.slice(1) : '';
  };
  readonly formatDate = formatDate;
  readonly message = signal('');
  readonly notice = signal('');
  async removeStudent(classId: string, studentId: string): Promise<void> {
    const group = this.classes.get(classId);
    const student = this.classes.students.find((item) => item.id === studentId);
    if (
      !group ||
      !group.ativa ||
      !student ||
      group.alunoIds.length <= 1
    )
      return;
    if (!(await this.confirm.confirm(
      `Os registros históricos de ${student.nome} serão preservados.`,
      { title: `Excluir a matrícula de ${student.nome}?`, confirmLabel: 'Excluir', confirmIcon: 'person_remove' },
    ))) return;
    try {
      await this.classes.removeStudent(classId, studentId);
      this.message.set('');
      this.notice.set('Matrícula excluída.');
    } catch (error) {
      this.notice.set('');
      this.message.set(errorMessage(error));
    }
  }
}
