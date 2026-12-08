import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { ClassesStore } from './classes.store';
import { contextParam } from '../../core/navigation/context';
import { AcademicState } from '../../academic/academic-state';

export const classAccessGuard: CanActivateFn = (route) =>
  !inject(AcademicState).ready() ||
  !!inject(ClassesStore).get(contextParam(route, 'turma') ?? '') ||
  inject(Router).createUrlTree(['/turmas'], { queryParams: { indisponivel: '1' } });
