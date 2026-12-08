import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { classFromRoute } from './class-context';
import { ClassesStore } from './classes.store';
import { Router, RouterLink } from '@angular/router';
import { navigationUrl } from '../../core/navigation/context';
import { isLessonTaught } from '../../domain/academic-records';
import { Action } from '../../shared/ui/action';
import { Badge } from '../../shared/ui/badge';
import { DataTable } from '../../shared/ui/data-table';
import { ListHeader } from '../../shared/ui/list-header';
import { Pagination, TablePage } from '../../shared/ui/pagination';
import { Tooltip } from '../../shared/ui/tooltip';
import { formatDate } from '../../shared/utils/dates';
import { AttendanceStore } from '../attendance/attendance.store';
import { LessonsStore } from '../lessons/lessons.store';

@Component({
  selector: 'app-class-lessons',
  imports: [RouterLink, Action, Badge, DataTable, ListHeader, Pagination, Tooltip],
  templateUrl: './class-lessons.html',
  styleUrl: './class-lessons.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassLessons {
  readonly classes = inject(ClassesStore);
  readonly group = classFromRoute();
  private readonly router = inject(Router);
  private readonly attendance = inject(AttendanceStore);
  private readonly lessonsStore = inject(LessonsStore);
  readonly formatDate = formatDate;

  readonly lessons = computed(() =>
    this.lessonsStore
      .records()
      .filter((lesson) => lesson.turmaId === this.group()?.id)
      .sort((a, b) => b.data.localeCompare(a.data)),
  );
  readonly lessonPaging = new TablePage(() => this.lessons().length);
  readonly visibleLessons = computed(() => {
    const attendance = this.attendance.records();
    return this.lessonPaging.slice(this.lessons()).map((lesson) => ({
      ...lesson,
      taught: isLessonTaught(lesson, attendance),
    }));
  });
  get currentUrl(): string {
    return navigationUrl(this.router);
  }
}
