import '@angular/compiler';
import { Injector } from '@angular/core';
import { expect, test } from '@playwright/test';
import { DataDiagnostics } from '../src/app/core/api/data-diagnostics';
import { StorageService } from '../src/app/core/api/mock/data/storage.service';

test('reverte uma gravação composta interrompida e mantém o snapshot observado', () => {
  const previousProperty = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map([
    ['alunos', '["original"]'],
    ['turmas', '["original"]'],
  ]);
  let failWrite = true;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (failWrite && key === 'turmas') throw new Error('Armazenamento cheio');
        values.set(key, value);
      },
      removeItem: (key: string) => values.delete(key),
    },
  });

  const injector = Injector.create({ providers: [DataDiagnostics, StorageService] });
  try {
    const storage = injector.get(StorageService);
    const strings = (value: unknown): value is string[] =>
      Array.isArray(value) && value.every((item) => typeof item === 'string');
    const students = storage.collection('alunos', [], strings);
    const changes = [
      ['alunos', ['novo']],
      ['turmas', ['nova']],
    ] as const;
    expect(() => storage.writeMany(changes)).toThrow(/Não foi possível salvar/);
    expect(values.get('alunos')).toBe('["original"]');
    expect(values.get('turmas')).toBe('["original"]');
    expect(students()).toEqual(['original']);
    failWrite = false;
    storage.writeMany(changes);
    expect(students()).toEqual(['novo']);
    expect(values.get('turmas')).toBe('["nova"]');
  } finally {
    injector.destroy();
    if (previousProperty) Object.defineProperty(globalThis, 'localStorage', previousProperty);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
