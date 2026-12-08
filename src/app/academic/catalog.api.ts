import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_CONFIG, apiUrl } from '../core/api/api.config';
import type { CatalogDto, CatalogRegistration, ListResponse } from '../core/api/contracts';
import type { Student } from '../domain/models';

@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);
  catalog() {
    return this.http.get<CatalogDto>(apiUrl(this.config.baseUrl, 'catalogo'));
  }
  students() {
    return this.http.get<ListResponse<Student>>(apiUrl(this.config.baseUrl, 'alunos'));
  }
  register(body: CatalogRegistration) {
    return this.http.post<CatalogDto>(apiUrl(this.config.baseUrl, 'catalogo'), body);
  }
  deleteModule(courseId: string, moduleId: string) {
    return this.http.delete<CatalogDto>(
      apiUrl(
        this.config.baseUrl,
        `catalogo/cursos/${encodeURIComponent(courseId)}/modulos/${encodeURIComponent(moduleId)}`,
      ),
    );
  }
  deleteLesson(courseId: string, moduleId: string, title: string) {
    return this.http.delete<CatalogDto>(
      apiUrl(
        this.config.baseUrl,
        `catalogo/cursos/${encodeURIComponent(courseId)}/modulos/${encodeURIComponent(moduleId)}/licoes/${encodeURIComponent(title)}`,
      ),
    );
  }
}
