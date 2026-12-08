import { computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ClassesStore } from './classes.store';

export function classFromRoute() {
  const classes = inject(ClassesStore);
  const parent = inject(ActivatedRoute).parent!;
  const params = toSignal(parent.paramMap, { requireSync: true });
  return computed(() => classes.get(params().get('turma') ?? ''));
}
