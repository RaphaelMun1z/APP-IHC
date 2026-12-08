import { inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { Observable } from 'rxjs';
import { RequestState } from '../api/request-state';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog.service';

export interface UnsavedChanges {
  hasUnsavedChanges(): boolean;
  saveChanges(navigateAfterSave?: boolean, signal?: AbortSignal): Promise<boolean>;
}
export async function confirmUnsavedChanges(
  component: UnsavedChanges,
  dialog: ConfirmDialogService,
  {
    saveLabel = 'Salvar e sair',
    discardLabel = 'Sair sem salvar',
    description = 'As alterações serão perdidas se você sair sem salvar.',
  } = {},
  signal?: AbortSignal,
): Promise<boolean> {
  if (!component.hasUnsavedChanges()) return true;
  const choice = await dialog.choose(
    {
      title: 'Alterações não salvas',
      description,
      cancelLabel: 'Continuar editando',
      confirmLabel: discardLabel,
      saveLabel,
      destructive: true,
    },
    signal,
  );
  if (signal?.aborted) return false;
  return choice === 'save' ? component.saveChanges(false, signal) : choice === 'confirm';
}
export const unsavedChangesGuard: CanDeactivateFn<UnsavedChanges> = (component) => {
  if (!component.hasUnsavedChanges()) return true;
  if (inject(RequestState).saving()) return false;
  const dialog = inject(ConfirmDialogService);
  return new Observable<boolean>((subscriber) => {
    const controller = new AbortController();
    void confirmUnsavedChanges(component, dialog, undefined, controller.signal).then(
      (allowed) => {
        subscriber.next(allowed);
        subscriber.complete();
      },
      (error: unknown) => subscriber.error(error),
    );
    return () => controller.abort();
  });
};
