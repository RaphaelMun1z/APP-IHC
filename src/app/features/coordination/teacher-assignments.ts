import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogStore } from '../../academic/catalog.store';
import { RequestState } from '../../core/api/request-state';
import { restoreOnReload } from '../../core/navigation/form-draft';
import { confirmUnsavedChanges, type UnsavedChanges } from '../../core/navigation/unsaved-changes';
import { teachingAssignments } from '../../domain/academic-records';
import { Action } from '../../shared/ui/action';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog.service';
import { Feedback } from '../../shared/ui/feedback';
import { toggleValue } from '../../shared/utils/collections';
import { errorMessage } from '../../shared/utils/errors';
import { ClassesStore } from '../classes/classes.store';

@Component({
  selector: 'app-teacher-assignments',
  imports: [Action, Feedback, RouterLink],
  templateUrl: './teacher-assignments.html',
  styleUrl: './coordination-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeacherAssignments implements UnsavedChanges {
  private readonly dialog = inject(ConfirmDialogService);
  readonly requests = inject(RequestState);
  readonly classes = inject(ClassesStore);
  readonly catalog = inject(CatalogStore).catalog;
  readonly classId = signal('');
  readonly classSearch = signal('');
  readonly visibleClasses = computed(() => {
    const query = this.classSearch().trim().toLocaleLowerCase('pt-BR');
    return this.classes
      .accessible()
      .filter(
        (group) =>
          group.id === this.classId() || group.nome.toLocaleLowerCase('pt-BR').includes(query),
      );
  });
  readonly group = computed(() => this.classes.get(this.classId()));
  readonly selected = signal<readonly string[]>([]);
  readonly teacherSearch = signal('');
  readonly visibleTeachers = computed(() => {
    const query = this.teacherSearch().trim().toLocaleLowerCase('pt-BR');
    return this.catalog().professores.filter((teacher) =>
      teacher.nome.toLocaleLowerCase('pt-BR').includes(query),
    );
  });
  readonly assignmentMessage = signal('');
  readonly assignmentError = signal(false);

  constructor() {
    const draft = restoreOnReload(() =>
      this.assignmentDirty() ? { classId: this.classId(), selected: this.selected() } : null,
    );
    if (draft && this.classes.get(draft.classId) && Array.isArray(draft.selected)) {
      this.classId.set(draft.classId);
      this.selected.set(draft.selected);
    }
  }

  readonly assignmentDirty = computed(() => {
    const group = this.group();
    if (!group) return false;
    const ids = teachingAssignments(group).map((row) => row.professorId);
    return ids.length !== this.selected().length || ids.some((id) => !this.selected().includes(id));
  });
  hasUnsavedChanges(): boolean {
    return this.assignmentDirty();
  }
  saveChanges(): Promise<boolean> {
    return this.saveTeachers();
  }
  async cancelChanges(): Promise<void> {
    if (this.requests.saving() || !(await confirmUnsavedChanges(this, this.dialog))) return;
    this.selectClass(this.classId());
  }
  async changeClass(event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const id = select.value;
    if (this.assignmentDirty()) {
      select.value = this.classId();
      if (
        this.requests.saving() ||
        !(await confirmUnsavedChanges(this, this.dialog, {
          saveLabel: 'Salvar e trocar',
          discardLabel: 'Trocar sem salvar',
          description:
            'As mudanças nos professores vinculados serão perdidas se você trocar de turma sem salvar.',
        }))
      )
        return;
    }
    select.value = id;
    this.selectClass(id);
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
    this.assignmentMessage.set('');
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
