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
        loadComponent: () => import('./academic-catalog').then((m) => m.AcademicCatalog),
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
