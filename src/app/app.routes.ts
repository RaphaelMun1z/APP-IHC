import { inject } from '@angular/core';
import { Router } from '@angular/router';
import type { Routes } from '@angular/router';
import { authGuard, loginEntryGuard } from './core/auth/auth.guards';
import { editableRoute } from './core/navigation/route-context';
import { classRoutes } from './features/classes/classes.routes';
import { coordinationRoutes } from './features/coordination/coordination.routes';
import { Login } from './features/auth/login';

const pages = [
  'login',
  'inicio',
  'turmas',
  'registro-aula',
  'presencas',
  'avaliacao',
  'historico',
  'coordenacao',
  'turma-form',
];
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'turmas' },
  { path: 'index.html', pathMatch: 'full', redirectTo: 'turmas' },
  ...pages.map((path) => ({
    path: `${path}.html`,
    redirectTo: () => {
      const router = inject(Router);
      const queryParams = router.getCurrentNavigation()?.extractedUrl.queryParams;
      return router.createUrlTree([`/${path}`], { queryParams });
    },
  })),
  {
    path: 'login',
    canActivate: [loginEntryGuard],
    title: 'Entrar | IPB',
    component: Login,
  },
  {
    path: '',
    canActivate: [authGuard],
    runGuardsAndResolvers: 'always',
    loadComponent: () => import('./layouts/app-layout').then((module) => module.AppLayout),
    children: [
      { path: 'inicio', pathMatch: 'full', redirectTo: 'turmas' },
      ...classRoutes,
      {
        path: 'perfil',
        title: 'Meu perfil | IPB',
        ...editableRoute(),
        loadComponent: () => import('./features/profile/profile').then((module) => module.Profile),
      },
      {
        path: 'pontos-mensais',
        title: 'Lançamento de horas-aula | IPB',
        loadComponent: () => import('./features/profile/monthly-time').then((m) => m.MonthlyTime),
      },
      {
        path: 'historico/:id',
        loadComponent: () => import('./features/history/record-page').then((m) => m.RecordPage),
      },
      {
        path: 'registro-aula',
        title: 'Registro de aula | IPB',
        ...editableRoute('turma', 'id', 'data'),
        loadComponent: () =>
          import('./features/lessons/lesson-editor').then((module) => module.LessonEditor),
      },
      {
        path: 'presencas',
        title: 'Frequência | IPB',
        ...editableRoute('turma', 'data'),
        loadComponent: () =>
          import('./features/attendance/attendance').then((module) => module.Attendance),
      },
      {
        path: 'avaliacao',
        title: 'Avaliação dos alunos | IPB',
        ...editableRoute('turma', 'aula', 'data'),
        loadComponent: () =>
          import('./features/assessments/assessments').then((module) => module.Assessments),
      },
      {
        path: 'avaliacao/:aulaId',
        title: 'Avaliação dos alunos | IPB',
        ...editableRoute('turma', 'aula', 'data'),
        loadComponent: () =>
          import('./features/assessments/assessments').then((module) => module.Assessments),
      },
      { path: 'historico', pathMatch: 'full', redirectTo: 'turmas' },
      ...coordinationRoutes,
      {
        path: 'turma-form',
        ...editableRoute('turma'),
        title: 'Turma | IPB',
        loadComponent: () =>
          import('./features/coordination/class-editor').then((module) => module.ClassEditor),
      },
    ],
  },
  {
    path: '**',
    title: 'Página não encontrada | IPB',
    loadComponent: () => import('./shared/ui/not-found').then((module) => module.NotFound),
  },
];
