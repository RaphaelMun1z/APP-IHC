import { Injectable, inject } from '@angular/core';
import { catchError, finalize, firstValueFrom, forkJoin, map, of, shareReplay, tap } from 'rxjs';
import type { Observable } from 'rxjs';
import { ClassesApi } from '../features/classes/classes.api';
import { LessonsApi } from '../features/lessons/lessons.api';
import { AttendanceApi } from '../features/attendance/attendance.api';
import { AssessmentsApi } from '../features/assessments/assessments.api';
import { CatalogApi } from './catalog.api';
import { AcademicState } from './academic-state';
import { errorMessage } from '../shared/utils/errors';

@Injectable({ providedIn: 'root' })
export class AcademicBootstrap {
  private readonly classes = inject(ClassesApi);
  private readonly catalog = inject(CatalogApi);
  private readonly lessons = inject(LessonsApi);
  private readonly attendance = inject(AttendanceApi);
  private readonly assessments = inject(AssessmentsApi);
  private readonly state = inject(AcademicState);
  private inFlight?: Observable<boolean>;

  load(): Observable<boolean> {
    if (this.state.ready()) return of(true);
    if (this.inFlight) return this.inFlight;
    this.state.error.set('');
    this.inFlight = forkJoin({
      classes: this.classes.list(),
      pins: this.classes.pins(),
      catalog: this.catalog.catalog(),
      students: this.catalog.students(),
      lessons: this.lessons.list(),
      attendance: this.attendance.list(),
      assessments: this.assessments.list(),
    }).pipe(
      tap((data) => {
        this.state.load({
          classes: data.classes.items,
          pins: data.pins.turmaIds,
          catalog: data.catalog,
          students: data.students.items,
          lessons: data.lessons.items,
          attendance: Object.fromEntries(
            data.attendance.items.map(({ turmaId, dias }) => [turmaId, dias]),
          ),
          assessments: Object.fromEntries(
            data.assessments.registros.map((item) => [item.lessonId, item]),
          ),
          unlinked: data.assessments.legadasSemAula,
          migrationMessage: data.assessments.avisoMigracao,
        });
      }),
      map(() => true),
      catchError((error: unknown) => {
        this.state.error.set(errorMessage(error));
        return of(false);
      }),
      finalize(() => {
        this.inFlight = undefined;
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
    return this.inFlight;
  }

  async retry(): Promise<void> {
    await firstValueFrom(this.load());
  }
}
