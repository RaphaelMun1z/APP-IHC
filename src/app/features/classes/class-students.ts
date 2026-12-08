import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { classFromRoute } from './class-context';
import { ClassesStore } from './classes.store';
import { Router, RouterLink } from '@angular/router';
import { navigationUrl } from '../../core/navigation/context';
import { Action } from '../../shared/ui/action';
import { Badge } from '../../shared/ui/badge';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog.service';
import { RequestState } from '../../core/api/request-state';
import { DataTable } from '../../shared/ui/data-table';
import { Feedback } from '../../shared/ui/feedback';
import { ListHeader } from '../../shared/ui/list-header';
import { Pagination, TablePage } from '../../shared/ui/pagination';
import { PersonAvatar } from '../../shared/ui/person-avatar';
import { Tooltip } from '../../shared/ui/tooltip';
import { errorMessage } from '../../shared/utils/errors';
import { AttendanceStore } from '../attendance/attendance.store';

@Component({
  selector: 'app-class-students',
  imports: [
    RouterLink,
    Action,
    Badge,
    DataTable,
    Feedback,
    ListHeader,
    Pagination,
    PersonAvatar,
    Tooltip,
  ],
  templateUrl: './class-students.html',
  styleUrl: './class-students.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassStudents {
  readonly classes = inject(ClassesStore);
  readonly group = classFromRoute();
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly requests = inject(RequestState);
  private readonly attendance = inject(AttendanceStore);
  readonly students = computed(() => {
    const group = this.group();
    return group ? this.classes.roster(group.id) : [];
  });
  readonly studentPaging = new TablePage(() => this.students().length);
  readonly visibleStudents = computed(() => this.studentPaging.slice(this.students()));
  readonly absences = computed(() => {
    const counts: Record<string, number> = {};
    const days = this.attendance.records()[this.group()?.id ?? ''] ?? {};
    for (const day of Object.values(days)) {
      for (const [id, mark] of Object.entries(day)) {
        if (mark === 'falta' || (mark !== null && typeof mark === 'object'))
          counts[id] = (counts[id] ?? 0) + 1;
      }
    }
    return counts;
  });
  get currentUrl(): string {
    return navigationUrl(this.router);
  }
  readonly message = signal('');
  readonly notice = signal('');
  async removeStudent(classId: string, studentId: string): Promise<void> {
    const group = this.classes.get(classId);
    const student = this.classes.students.find((item) => item.id === studentId);
    if (!group || !group.ativa || !student || group.alunoIds.length <= 1 || this.requests.saving())
      return;
    if (
      !(await this.confirm.confirm({
        title: 'Remover matrícula?',
        description: `${student.nome} sairá da lista de alunos de ${group.nome}. Os registros anteriores continuarão no histórico.`,
        cancelLabel: 'Manter matrícula',
        confirmLabel: 'Remover matrícula',
        confirmIcon: 'person_remove',
        destructive: true,
      }))
    )
      return;
    this.message.set('');
    this.notice.set('');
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
