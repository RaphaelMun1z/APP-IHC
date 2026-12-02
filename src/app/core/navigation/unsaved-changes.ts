import { inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { RequestState } from '../api/request-state';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog';

export interface UnsavedChanges {
  hasUnsavedChanges(): boolean;
  saveChanges(): Promise<boolean>;
}
export async function confirmUnsavedChanges(
  component: UnsavedChanges,
  dialog: ConfirmDialogService,
  { saveLabel = 'Salvar e sair', discardLabel = 'Sair sem salvar' } = {},
): Promise<boolean> {
  if (!component.hasUnsavedChanges()) return true;
  const choice = await dialog.choose('', {
    title: 'Alterações não salvas',
    cancelLabel: 'Continuar editando',
    confirmLabel: discardLabel,
    saveLabel,
  });
  return choice === 'save' ? component.saveChanges() : choice === 'confirm';
}
export const unsavedChangesGuard: CanDeactivateFn<UnsavedChanges> = (component) =>
  (!component.hasUnsavedChanges() || !inject(RequestState).saving()) &&
  confirmUnsavedChanges(component, inject(ConfirmDialogService));
