import type { Routes } from '@angular/router';
import { coordinationGuard } from '../../core/auth/auth.guards';
import { unsavedChangesGuard } from '../../core/navigation/unsaved-changes';

export const coordinationRoutes: Routes = [
  {
    path: 'coordenacao',
    canActivate: [coordinationGuard],
    title: 'Coordenação pedagógica | IPB',
    loadComponent: () => import('./coordination-layout').then((m) => m.CoordinationLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'cursos',
      },
      ...[
        ['modulos', 'modulo'],
        ['licoes', 'licao'],
        ['professores', 'professor'],
      ].flatMap(([path, kind]) => [
        {
          path,
          data: { kind },
          loadComponent: () => import('./entity-list').then((m) => m.EntityList),
        },
        {
          path: `${path}/novo`,
          data: { kind },
          canDeactivate: [unsavedChangesGuard],
          loadComponent: () => import('./catalog-registration').then((m) => m.CatalogRegistration),
        },
      ]),
      {
        path: 'cursos',
        data: { section: 'cursos' },
        loadComponent: () => import('./academic-catalog').then((m) => m.AcademicCatalog),
      },
      {
        path: 'equipe',
        data: { section: 'equipe' },
        loadComponent: () => import('./academic-catalog').then((m) => m.AcademicCatalog),
      },
      {
        path: 'equipe/novo',
        data: { kind: 'coordenador' },
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./catalog-registration').then((m) => m.CatalogRegistration),
      },
      {
        path: 'cursos/novo',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./course-wizard').then((m) => m.CourseWizard),
      },
      {
        path: 'cadastros',
        canDeactivate: [unsavedChangesGuard],
        title: 'Cadastros pedagógicos | IPB',
        loadComponent: () => import('./catalog-registration').then((m) => m.CatalogRegistration),
      },
      {
        path: 'vinculos',
        canDeactivate: [unsavedChangesGuard],
        title: 'Professores por turma | IPB',
        loadComponent: () => import('./teacher-assignments').then((m) => m.TeacherAssignments),
      },
    ],
  },
];
