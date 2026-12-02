import { Pagination, TablePage } from '../../shared/ui/pagination';
import { ListHeader } from '../../shared/ui/list-header';
import { PersonAvatar } from '../../shared/ui/person-avatar';
import { DataTable } from '../../shared/ui/data-table';
import { Action } from '../../shared/ui/action';
import { contextParam, navigationUrl, returnTo } from '../../core/navigation/context';
import { ClassNavigationState } from '../../core/navigation/class-navigation-state';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { AssessmentMark, StudentAssessment } from '../../core/models/domain';
import { ClassesStore } from '../classes/classes.store';
import { AssessmentsStore, nextAssessment } from './assessments.store';
import { LessonsStore } from '../lessons/lessons.store';
import type { UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { Feedback } from '../../shared/ui/feedback';
import { errorMessage } from '../../shared/utils/errors';
import { formatDate, localDate } from '../../shared/utils/dates';
import { Tooltip } from '../../shared/ui/tooltip';
import { restoreOnReload } from '../../core/navigation/form-draft';
import { RequestState } from '../../core/api/request-state';

@Component({
  selector: 'app-assessments',
  imports: [
    Tooltip,
    Pagination,
    ListHeader,
    PersonAvatar,
    DataTable,
    Action,
    RouterLink,
    Feedback,
  ],
  templateUrl: './assessments.html',
  styleUrl: './assessments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Assessments implements UnsavedChanges {
  private readonly navigationState = inject(ClassNavigationState);
  readonly classes = inject(ClassesStore);
  readonly store = inject(AssessmentsStore);
  readonly requests = inject(RequestState);
  readonly lessons = inject(LessonsStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = this.route.snapshot.queryParamMap;
  private readonly queryParams = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  readonly fixedClass = this.route.snapshot.pathFromRoot.some((node) => node.paramMap.has('turma'));
  readonly contextClass = contextParam(this.route.snapshot, 'turma');
  readonly back = returnTo(
    this.route.snapshot,
    this.contextClass ? `/turmas/${this.contextClass}/avaliacoes` : '/turmas',
  );
  readonly currentUrl = navigationUrl(this.router);
  readonly selectedLessonId = computed(() => {
    const query = this.queryParams();
    const requestedLesson =
      this.route.snapshot.paramMap.get('aulaId') ??
      contextParam(this.route.snapshot, 'id') ??
      query.get('aula') ??
      '';
    const legacyDate = query.get('data') ?? '';
    return (
      requestedLesson ||
      (legacyDate
        ? (this.lessons
            .records()
            .find(
              (lesson) =>
                lesson.turmaId === (this.contextClass ?? this.params.get('turma') ?? this.classes.active()[0]?.id) &&
                lesson.data === legacyDate,
            )?.id ?? '')
        : '')
    );
  });
  readonly selectedLesson = computed(() => {
    const lesson = this.lessons.records().find((item) => item.id === this.selectedLessonId());
    return lesson && (!this.contextClass || lesson.turmaId === this.contextClass)
      ? lesson
      : undefined;
  });
  readonly group = computed(() =>
    this.classes.get(this.selectedLesson()?.turmaId ?? this.contextClass ?? ''),
  );
  readonly lessonIsFuture = computed(() => (this.selectedLesson()?.data ?? '') > localDate());
  readonly canEdit = computed(() => {
    const group = this.group();
    return !!group?.ativa && this.classes.canTeach(group.id) && !this.lessonIsFuture();
  });
  readonly listLessons = computed(() =>
    this.lessons
      .records()
      .filter((lesson) => !this.contextClass || lesson.turmaId === this.contextClass)
      .sort((a, b) => b.data.localeCompare(a.data)),
  );
  readonly rows = signal<readonly StudentAssessment[]>([]);
  readonly formatDate = formatDate;
  readonly dirty = computed(() => {
    const previous = this.store.records()[this.selectedLessonId()]?.alunos ?? [];
    return this.rows().some(({ id, avaliacoes }) => {
      const saved = previous.find((student) => student.id === id)?.avaliacoes;
      return Object.entries(avaliacoes).some(([criterion, mark]) => mark !== (saved?.[criterion] ?? null));
    });
  });
  readonly message = signal('');
  readonly isError = signal(false);
  constructor() {
    let draft = restoreOnReload(() => this.dirty() ? {
      lessonId: this.selectedLessonId(), rows: this.rows(), dirty: true,
    } : null);
    let activeLessonId = '';
    effect(() => {
      const lesson = this.selectedLesson();
      const lessonId = lesson?.id ?? '';
      if (lessonId === activeLessonId) return;
      activeLessonId = lessonId;
      const restored = !!lesson && !!draft?.dirty && draft.lessonId === lesson.id;
      this.rows.set(restored && draft ? draft.rows : lesson ? this.store.roster(lesson.id) : []);
      if (restored) draft = null;
      this.paging.page.set(1);
      this.message.set('');
      this.rememberDate();
    });
  }
  private rememberDate(): void {
    const lesson = this.selectedLesson();
    if (this.fixedClass && lesson)
      this.navigationState.remember(lesson.turmaId, 'avaliacoes', lesson.data);
  }
  hasUnsavedChanges(): boolean {
    return this.dirty();
  }
  cycle(studentId: string, criterionId: string): void {
    if (!this.selectedLesson() || !this.canEdit() || this.requests.saving()) return;
    this.rows.update((rows) =>
      rows.map((student) =>
        student.id === studentId
          ? {
              ...student,
              avaliacoes: {
                ...student.avaliacoes,
                [criterionId]: nextAssessment(student.avaliacoes[criterionId] ?? null),
              },
            }
          : student,
      ),
    );
    this.message.set('');
  }
  label(mark: AssessmentMark | undefined): string {
    return mark === 'ok'
      ? 'Atendeu ao critério'
      : mark === 'nao-ok'
        ? 'Precisa desenvolver'
        : 'Sem avaliação';
  }
  async saveChanges(): Promise<boolean> {
    const lesson = this.selectedLesson();
    if (!lesson) {
      this.isError.set(true);
      this.message.set('Selecione uma aula para salvar a avaliação.');
      return false;
    }
    if (!this.canEdit() || !this.dirty() || this.requests.saving()) return false;
    try {
      await this.store.save(lesson.id, this.rows());
      this.rows.set(this.store.roster(lesson.id));
      this.isError.set(false);
      this.message.set('Avaliação salva e vinculada à aula.');
      return true;
    } catch (error: unknown) {
      this.isError.set(true);
      this.message.set(errorMessage(error));
      return false;
    }
  }
  readonly backLink = this.router.parseUrl(this.back);
  readonly lessonPaging = new TablePage(() => this.listLessons().length);
  readonly visibleLessons = computed(() => this.lessonPaging.slice(this.listLessons()));
  readonly paging = new TablePage(() => this.rows().length);
  readonly visibleRows = computed(() => this.paging.slice(this.rows()));
  readonly unlinkedLegacy = computed(() =>
    this.store.unlinkedLegacy().filter((item) => !this.contextClass || item.classId === this.contextClass),
  );
  readonly legacyPaging = new TablePage(() => this.unlinkedLegacy().length);
  readonly visibleLegacy = computed(() => this.legacyPaging.slice(this.unlinkedLegacy()));
}
