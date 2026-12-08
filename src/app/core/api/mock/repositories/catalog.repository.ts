import { Injectable, inject } from '@angular/core';
import { criteria, demoCoordinator, isCatalog, legacyCatalog } from '../data/catalog';
import type { CatalogRecords } from '../data/catalog';
import { storageKeys } from '../data/storage-keys';
import { StorageService } from '../data/storage.service';
import type { Course, Teacher } from '../../../../domain/models';
import {
  ApiFailure,
  teacherProfileEmailPattern,
  teacherProfileFieldMaxLength,
} from '../../contracts';
import type { TeacherProfileRequest } from '../../contracts';
import { MockSession } from '../mock-session';

function requiredText(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 150)
    throw new Error('Preencha os campos obrigatórios com até 150 caracteres.');
  return value.trim();
}

function positiveInteger(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1)
    throw new Error('Informe um número inteiro positivo.');
  return value;
}

@Injectable({ providedIn: 'root' })
export class MockCatalogRepository {
  private readonly auth = inject(MockSession);
  private readonly storage = inject(StorageService);
  readonly records = this.storage.collection<CatalogRecords>(
    storageKeys.catalog,
    legacyCatalog,
    isCatalog,
  );

  snapshot() {
    return { ...this.records(), criterios: criteria };
  }

  updateProfile(input: TeacherProfileRequest): Teacher {
    const user = this.auth.user();
    if (user?.perfil !== 'professor')
      throw new ApiFailure(403, {
        code: 'FORBIDDEN',
        message: 'Apenas professores podem editar este perfil.',
      });

    const catalog = this.storage.read(storageKeys.catalog, legacyCatalog, isCatalog);
    const teacher = catalog.professores.find(({ id }) => id === user.id);
    if (!teacher)
      throw new ApiFailure(404, {
        code: 'NOT_FOUND',
        message: 'Cadastro do professor não encontrado.',
      });

    if (Object.values(input).some((value) => value.length > teacherProfileFieldMaxLength))
      throw new Error(`Use até ${teacherProfileFieldMaxLength} caracteres por campo.`);
    const nome = requiredText(input.nome);
    const email = input.email.trim().toLowerCase();
    const telefone = input.telefone.trim();
    if (email && !teacherProfileEmailPattern.test(email))
      throw new Error('Informe um e-mail válido.');
    if (
      email &&
      catalog.professores.some(
        (person) => person.id !== user.id && person.email?.toLowerCase() === email,
      )
    )
      throw new Error('Já existe um professor com esse e-mail.');

    const updated = {
      ...teacher,
      nome,
      email: email || undefined,
      telefone: telefone || undefined,
    };
    this.storage.write(storageKeys.catalog, {
      ...catalog,
      professores: catalog.professores.map((person) => (person.id === user.id ? updated : person)),
    });
    return updated;
  }

  requireCoordinator(): string {
    const user = this.auth.user();
    if (
      user?.perfil !== 'coordenacao' ||
      !this.records().coordenadores.some(({ id }) => id === user.id)
    )
      throw new ApiFailure(403, {
        code: 'FORBIDDEN',
        message: 'Ação reservada à coordenação pedagógica.',
      });
    return user.id;
  }

  coordinatorForNewRecord(): string {
    const user = this.auth.user();
    return user?.perfil === 'coordenacao' ? this.requireCoordinator() : demoCoordinator.id;
  }

  deleteModule(courseId: string, moduleId: string, usedByClass: boolean) {
    this.requireCoordinator();
    const catalog = this.records();
    const course = catalog.cursos.find((item) => item.id === courseId);
    if (!course || !course.modulos.some((item) => item.id === moduleId))
      throw new ApiFailure(404, { code: 'NOT_FOUND', message: 'Módulo não encontrado.' });
    if (usedByClass)
      throw new ApiFailure(409, {
        code: 'MODULE_IN_USE',
        message: 'Este módulo está vinculado a uma turma e não pode ser excluído.',
      });
    this.storage.write(storageKeys.catalog, {
      ...catalog,
      cursos: catalog.cursos.map((item) =>
        item.id === courseId
          ? { ...item, modulos: item.modulos.filter((module) => module.id !== moduleId) }
          : item,
      ),
    });
    return this.snapshot();
  }

  deleteLesson(courseId: string, moduleId: string, title: string, usedByLesson: boolean) {
    this.requireCoordinator();
    const catalog = this.records();
    const course = catalog.cursos.find((item) => item.id === courseId);
    const module = course?.modulos.find((item) => item.id === moduleId);
    if (!module || !module.licoes.includes(title))
      throw new ApiFailure(404, { code: 'NOT_FOUND', message: 'Lição não encontrada.' });
    if (usedByLesson)
      throw new ApiFailure(409, {
        code: 'LESSON_IN_USE',
        message: 'Esta lição está vinculada a uma aula registrada e não pode ser excluída.',
      });
    this.storage.write(storageKeys.catalog, {
      ...catalog,
      cursos: catalog.cursos.map((item) =>
        item.id !== courseId
          ? item
          : {
              ...item,
              modulos: item.modulos.map((entry) =>
                entry.id !== moduleId
                  ? entry
                  : {
                      ...entry,
                      licoes: entry.licoes.filter((lesson) => lesson !== title),
                      curriculo: entry.curriculo?.filter((lesson) => lesson.titulo !== title),
                    },
              ),
            },
      ),
    });
    return this.snapshot();
  }

  register(input: Record<string, unknown>) {
    const coordenadorId = this.requireCoordinator();
    const catalog = this.records();
    const id = crypto.randomUUID();
    switch (input['tipo']) {
      case 'professor':
      case 'coordenador': {
        const nome = requiredText(input['nome']);
        const cpf = requiredText(input['cpf']).replace(/[.\s-]/g, '');
        const email = requiredText(input['email']).toLowerCase();
        if (!/^\d{11}$/.test(cpf) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          throw new Error('Informe um CPF com 11 dígitos e um e-mail válido.');
        const key = input['tipo'] === 'professor' ? 'professores' : 'coordenadores';
        if (catalog[key].some((person) => person.cpf === cpf || person.email === email))
          throw new Error('Já existe um cadastro com esse CPF ou e-mail.');
        const person = { id, nome, cpf, email };
        const row =
          key === 'professores' ? { ...person, telefone: requiredText(input['telefone']) } : person;
        this.storage.write(storageKeys.catalog, { ...catalog, [key]: [...catalog[key], row] });
        break;
      }
      case 'curso': {
        const course: Course = {
          id,
          coordenadorId,
          nome: requiredText(input['nome']),
          area: requiredText(input['area']),
          cargaHorariaTotal: positiveInteger(input['cargaHorariaTotal']),
          modulos: [],
        };
        this.storage.write(storageKeys.catalog, {
          ...catalog,
          cursos: [...catalog.cursos, course],
        });
        break;
      }
      case 'modulo':
      case 'licao': {
        const course = catalog.cursos.find(({ id }) => id === input['cursoId']);
        if (!course) throw new Error('Curso não encontrado.');
        const numero = positiveInteger(input['numero']);
        let modulos = course.modulos;
        if (input['tipo'] === 'modulo') {
          if (modulos.some((module) => module.numero === numero))
            throw new Error('Já existe um módulo com esse número no curso.');
          modulos = [
            ...modulos,
            {
              id,
              cursoId: course.id,
              numero,
              nome: requiredText(input['nome']),
              licoes: [],
              curriculo: [],
            },
          ];
        } else {
          const module = modulos.find(({ id }) => id === input['moduloId']);
          if (!module) throw new Error('Módulo não encontrado no curso.');
          const titulo = requiredText(input['titulo']);
          if (
            module.curriculo?.some((lesson) => lesson.numero === numero) ||
            module.licoes.includes(titulo)
          )
            throw new Error('Já existe uma lição com esse número ou título no módulo.');
          const lesson = { id, moduloId: module.id, coordenadorId, numero, titulo };
          modulos = modulos.map((row) =>
            row.id === module.id
              ? {
                  ...row,
                  curriculo: [...(row.curriculo ?? []), lesson],
                  licoes: [...row.licoes, titulo],
                }
              : row,
          );
        }
        this.storage.write(storageKeys.catalog, {
          ...catalog,
          cursos: catalog.cursos.map((row) => (row.id === course.id ? { ...row, modulos } : row)),
        });
        break;
      }
      default:
        throw new Error('Selecione um tipo de cadastro pedagógico.');
    }
    return this.snapshot();
  }
}
