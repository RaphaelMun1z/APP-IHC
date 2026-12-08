import { Injectable, computed, inject } from '@angular/core';
import { StorageService } from '../data/storage.service';
import { storageKeys } from '../data/storage-keys';
import { isLessons } from '../data/validators';
import { MockSession } from '../mock-session';
import type { Lesson, LessonInput } from '../../../../domain/models';
import { lessonTypes } from '../../../../domain/models';
import { MockClassesRepository } from './classes.repository';
import {
  lessonDateIssue,
  lessonDurationMinutes,
  teaches,
} from '../../../../domain/academic-records';
import { ApiFailure } from '../../contracts';

@Injectable({ providedIn: 'root' })
export class MockLessonsRepository {
  private readonly storage = inject(StorageService);
  private readonly classes = inject(MockClassesRepository);
  private readonly auth = inject(MockSession);
  private readonly all = this.storage.collection<readonly Lesson[]>(
    storageKeys.lessons,
    [],
    isLessons,
  );
  readonly records = computed(() =>
    this.all().filter((lesson) => this.classes.get(lesson.turmaId)),
  );
  save(input: LessonInput): Lesson {
    const group = this.classes.require(input.turmaId, true);
    const module = this.classes.module(input.cursoId, input.moduloId);
    if (
      !module ||
      !input.licoes.length ||
      input.licoes.some((lesson) => !module.licoes.includes(lesson))
    )
      throw new Error('Selecione o módulo e pelo menos uma lição.');
    if (!Object.hasOwn(lessonTypes, input.tipo)) throw new Error('Selecione o tipo de aula.');
    if (input.notas.length > 600) throw new Error('As observações devem ter até 600 caracteres.');
    const previous = input.id ? this.all().find((lesson) => lesson.id === input.id) : undefined;
    if (input.id && !previous) throw new Error('Registro não encontrado.');
    if (previous) this.classes.require(previous.turmaId, true);
    const dateIssue = lessonDateIssue(group, input.data, previous);
    if (dateIssue) throw new Error(dateIssue);
    if (
      this.all().some(
        (lesson) =>
          lesson.id !== input.id && lesson.turmaId === input.turmaId && lesson.data === input.data,
      )
    )
      throw new Error(
        'Já existe uma aula nesta data para a turma. Abra o registro na aba Aulas para editá-lo.',
      );
    const user = this.auth.user();
    if (!user || !teaches(group, user))
      throw new ApiFailure(403, {
        code: 'FORBIDDEN',
        message: 'Somente professores vinculados à turma podem registrar aulas.',
      });
    const savedDuration =
      previous?.turmaId === input.turmaId && previous.data === input.data
        ? previous.duracaoMinutos
        : undefined;
    const duration = savedDuration ?? lessonDurationMinutes(group, input.data);
    const saved: Lesson = {
      ...input,
      duracaoMinutos: duration ?? undefined,
      licaoIds: [...new Set(input.licoes)].flatMap(
        (title) =>
          module.curriculo?.filter(({ titulo }) => titulo === title).map(({ id }) => id) ?? [],
      ),
      notas: input.notas.trim(),
      id: previous?.id ?? crypto.randomUUID(),
      professorId: previous?.professorId ?? user.id,
      atualizadoEm: new Date().toISOString(),
    };
    this.storage.write(storageKeys.lessons, [
      ...this.all().filter((lesson) => lesson.id !== saved.id),
      saved,
    ]);
    return saved;
  }
}
