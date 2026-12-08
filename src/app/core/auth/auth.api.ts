import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_CONFIG, apiUrl } from '../api/api.config';
import type { LoginRequest, SessionDto, TeacherProfileRequest } from '../api/contracts';
import type { Teacher } from '../../domain/models';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_CONFIG).baseUrl;
  private readonly url = apiUrl(this.baseUrl, 'auth/session');
  login(body: LoginRequest) {
    return this.http.post<SessionDto>(this.url, body);
  }
  session() {
    return this.http.get<SessionDto>(this.url);
  }
  updateProfile(body: TeacherProfileRequest) {
    return this.http.put<Teacher>(apiUrl(this.baseUrl, 'perfil'), body);
  }
  logout() {
    return this.http.delete<void>(this.url);
  }
}
