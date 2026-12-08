import { Injectable, inject } from '@angular/core';
import { tap } from 'rxjs';
import type { CatalogRegistration } from '../core/api/contracts';
import { RequestState } from '../core/api/request-state';
import { CatalogApi } from './catalog.api';
import { AcademicState } from './academic-state';

@Injectable({ providedIn: 'root' })
export class CatalogStore {
  private readonly api = inject(CatalogApi);
  private readonly state = inject(AcademicState);
  private readonly requests = inject(RequestState);
  readonly catalog = this.state.catalog;

  async register(input: CatalogRegistration): Promise<void> {
    await this.requests.mutate(
      this.api.register(input).pipe(tap((catalog) => this.state.update(() => ({ catalog })))),
    );
  }
  async deleteModule(courseId: string, moduleId: string): Promise<void> {
    await this.requests.mutate(
      this.api
        .deleteModule(courseId, moduleId)
        .pipe(tap((catalog) => this.state.update(() => ({ catalog })))),
    );
  }
  async deleteLesson(courseId: string, moduleId: string, title: string): Promise<void> {
    await this.requests.mutate(
      this.api
        .deleteLesson(courseId, moduleId, title)
        .pipe(tap((catalog) => this.state.update(() => ({ catalog })))),
    );
  }
}
