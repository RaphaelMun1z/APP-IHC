import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { classFromRoute } from './class-context';
import { ClassesStore } from './classes.store';
import { Badge } from '../../shared/ui/badge';
import { OverviewCard } from '../../shared/ui/overview-card';
import { PersonAvatar } from '../../shared/ui/person-avatar';
import { classMeetings, teachingAssignments } from '../../domain/academic-records';
import { weekdays } from '../../shared/utils/dates';

@Component({
  selector: 'app-class-overview',
  imports: [Badge, OverviewCard, PersonAvatar],
  templateUrl: './class-overview.html',
  styleUrl: './class-overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassOverview {
  readonly classes = inject(ClassesStore);
  readonly group = classFromRoute();
  readonly meetings = computed(() => {
    const group = this.group();
    return group ? classMeetings(group) : [];
  });
  readonly teachers = computed(() => {
    const group = this.group();
    const ids = group ? teachingAssignments(group).map(({ professorId }) => professorId) : [];
    return this.classes.teachers.filter((teacher) => ids.includes(teacher.id));
  });
  readonly weekdays = weekdays;
}
