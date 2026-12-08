import { ApiFailure } from '../../core/api/contracts';

export function errorMessage(error: unknown): string {
  return error instanceof ApiFailure
    ? error.message
    : 'Não foi possível concluir a operação. Tente novamente.';
}
