import { Injectable, computed, inject } from '@angular/core';
import { tap } from 'rxjs';
import { AcademicState } from '../../academic/academic-state';
import { RequestState } from '../../core/api/request-state';
import type { AttendanceData, AttendanceDay } from '../../domain/models';
import { ClassesStore } from '../classes/classes.store';
import { AttendanceApi } from './attendance.api';

@Injectable({ providedIn: 'root' })
export class AttendanceStore {
  private readonly state = inject(AcademicState);
  private readonly classes = inject(ClassesStore);
  private readonly api = inject(AttendanceApi);
  private readonly requests = inject(RequestState);
  readonly records = computed<AttendanceData>(() =>
    Object.fromEntries(
      this.classes.accessible().map((group) => [group.id, this.state.attendance()[group.id] ?? {}]),
    ),
  );
  async saveMonth(classId: string, days: Readonly<Record<string, AttendanceDay>>): Promise<void> {
    await this.requests.mutate(
      this.api.save(classId, { dias: days }).pipe(
        tap((saved) => {
          this.state.update(({ attendance }) => ({
            attendance: { ...attendance, [saved.turmaId]: saved.dias },
          }));
        }),
      ),
    );
  }
}
