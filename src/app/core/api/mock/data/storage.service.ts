import { inject, Injectable, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { DataDiagnostics } from '../../data-diagnostics';
import { ApiFailure } from '../../contracts';
import { errorMessage } from '../../../../shared/utils/errors';

@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly diagnostics = inject(DataDiagnostics);
  private readonly refreshers = new Map<string, Set<() => void>>();

  // Root-scoped stores keep a signal snapshot; computed values never perform I/O.
  collection<T>(
    key: string,
    fallback: T,
    validate: (value: unknown) => value is T,
    normalize: (value: unknown) => unknown = (value) => value,
  ): Signal<T> {
    const state = signal(this.read(key, fallback, validate, normalize));
    const refresh = () => state.set(this.read(key, fallback, validate, normalize));
    const refreshers = this.refreshers.get(key) ?? new Set<() => void>();
    refreshers.add(refresh);
    this.refreshers.set(key, refreshers);
    return state.asReadonly();
  }

  read<T>(
    key: string,
    fallback: T,
    validate: (value: unknown) => value is T,
    normalize: (value: unknown) => unknown = (value) => value,
  ): T {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return structuredClone(fallback);
      const value: unknown = normalize(JSON.parse(raw));
      if (!validate(value)) throw new Error('Formato de dados inválido.');
      return value;
    } catch {
      this.diagnostics.report(
        key,
        'Não foi possível ler parte dos dados locais. Os dados originais foram preservados. Verifique o armazenamento do navegador.',
      );
      return structuredClone(fallback);
    }
  }

  initialize(
    key: string,
    version: number,
    entries: (previouslyInitialized: boolean) => readonly (readonly [string, unknown])[],
  ): void {
    try {
      const previous = localStorage.getItem(key);
      if (Number(previous) >= version) return;
      this.writeMany([...entries(previous !== null), [key, version]]);
    } catch (error: unknown) {
      this.diagnostics.report(key, errorMessage(error));
    }
  }

  write(key: string, value: unknown): void {
    this.writeMany([[key, value]]);
  }

  writeMany(entries: readonly (readonly [string, unknown])[]): void {
    if (
      this.diagnostics.errors()['rollback'] ||
      entries.some(([key]) => this.diagnostics.errors()[key])
    )
      throw new ApiFailure(503, {
        code: 'LOCAL_STORAGE_UNAVAILABLE',
        message: 'Não foi possível salvar: existem dados locais inválidos ou indisponíveis.',
      });
    const previous = new Map<string, string | null>();
    const written: string[] = [];
    try {
      for (const [key] of entries) previous.set(key, localStorage.getItem(key));
      for (const [key, value] of entries) {
        localStorage.setItem(key, JSON.stringify(value));
        written.push(key);
      }
    } catch {
      try {
        for (const key of written.reverse()) {
          const value = previous.get(key) ?? null;
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, value);
        }
      } catch {
        this.diagnostics.report(
          'rollback',
          'Não foi possível restaurar todos os dados após a falha de gravação. Verifique o armazenamento antes de continuar.',
        );
      }
      throw new ApiFailure(503, {
        code: 'LOCAL_STORAGE_UNAVAILABLE',
        message:
          'Não foi possível salvar. Verifique o armazenamento do navegador e tente novamente.',
      });
    }
    for (const [key] of entries) for (const refresh of this.refreshers.get(key) ?? []) refresh();
  }
}
