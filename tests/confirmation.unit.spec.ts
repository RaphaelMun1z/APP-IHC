import { expect, test } from '@playwright/test';
import { ConfirmDialogService } from '../src/app/shared/ui/confirm-dialog.service';

const options = {
  title: 'Excluir turma?',
  description: 'Os registros serão excluídos.',
  cancelLabel: 'Manter turma',
  confirmLabel: 'Excluir turma',
};

test('uma confirmação ativa rejeita duplicatas e aceita uma única resposta', async () => {
  const service = new ConfirmDialogService();
  const first = service.confirm(options);
  const request = service.request()!;
  await expect(service.confirm(options)).resolves.toBe(false);
  service.answer(request, 'confirm');
  service.answer(request, 'cancel');
  await expect(first).resolves.toBe(true);
  expect(service.request()).toBeNull();
});

test('cancelar uma navegação encerra o modal e respostas antigas não alteram o novo', async () => {
  const service = new ConfirmDialogService();
  const controller = new AbortController();
  const first = service.choose(options, controller.signal);
  const previous = service.request()!;
  controller.abort();
  await expect(first).resolves.toBe('cancel');
  const next = service.choose(options);
  const current = service.request()!;
  service.answer(previous, 'confirm');
  expect(service.request()).toBe(current);
  service.answer(current, 'save');
  await expect(next).resolves.toBe('cancel');
});
