import type { Routes } from '@angular/router';
import { editableRoute } from '../../core/navigation/route-context';
import { classAccessGuard } from './class-access.guard';

export const classRoutes: Routes = [
  {
    path: 'turmas',
    title: 'Minhas turmas | IPB',
    loadComponent: () => import('./classes').then((module) => module.Classes),
  },
  {
    path: 'turmas/:turma',
    canActivate: [classAccessGuard],
    loadComponent: () => import('./class-shell').then((m) => m.ClassShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'visao-geral' },
      {
        path: 'alunos/:aluno/editar',
        ...editableRoute(),
        loadComponent: () => import('./student-registration').then((m) => m.StudentRegistration),
      },
      {
        path: 'alunos/novo',
        ...editableRoute(),
        loadComponent: () => import('./student-registration').then((m) => m.StudentRegistration),
      },
      {
        path: 'visao-geral',
        loadComponent: () => import('./class-overview').then((m) => m.ClassOverview),
      },
      {
        path: 'alunos',
        loadComponent: () => import('./class-students').then((m) => m.ClassStudents),
      },
      {
        path: 'aulas',
        loadComponent: () => import('./class-lessons').then((m) => m.ClassLessons),
      },
      {
        path: 'aulas/nova',
        ...editableRoute(),
        loadComponent: () => import('../lessons/lesson-editor').then((m) => m.LessonEditor),
      },
      {
        path: 'aulas/:id/editar',
        ...editableRoute(),
        loadComponent: () => import('../lessons/lesson-editor').then((m) => m.LessonEditor),
      },
      {
        path: 'registros/:id',
        data: { section: 'lesson' },
        loadComponent: () => import('../lessons/lesson-workspace').then((m) => m.LessonWorkspace),
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () => import('../history/record-page').then((m) => m.RecordPage),
          },
          {
            path: 'frequencia',
            ...editableRoute(),
            loadComponent: () => import('../attendance/attendance').then((m) => m.Attendance),
          },
          {
            path: 'avaliacoes',
            ...editableRoute('aula', 'data'),
            loadComponent: () => import('../assessments/assessments').then((m) => m.Assessments),
          },
        ],
      },
      {
        path: 'frequencia',
        ...editableRoute('data'),
        loadComponent: () => import('../attendance/attendance').then((m) => m.Attendance),
      },
      {
        path: 'avaliacoes',
        ...editableRoute('aula', 'data'),
        loadComponent: () => import('../assessments/assessments').then((m) => m.Assessments),
      },
      {
        path: 'avaliacoes/:aulaId',
        ...editableRoute('aula', 'data'),
        loadComponent: () => import('../assessments/assessments').then((m) => m.Assessments),
      },
      {
        path: 'gerenciar',
        ...editableRoute(),
        loadComponent: () => import('../coordination/class-editor').then((m) => m.ClassEditor),
      },
    ],
  },
];
