import { expect, test } from '@playwright/test';
import {
  classMeetings,
  enrollments,
  isLessonTaught,
  lessonDateIssue,
  lessonDurationMinutes,
  teaches,
} from '../src/app/domain/academic-records';
import type { SchoolClass } from '../src/app/domain/models';
import {
  attendanceColumns,
  nextAttendance,
} from '../src/app/features/attendance/attendance-calendar';
import { attendanceChanges, attendanceMark } from '../src/app/features/attendance/attendance-draft';
import { internalReturn, safeReturn } from '../src/app/core/navigation/return-url';

const legacyClass: SchoolClass = {
  id: 'ihc',
  nome: 'IHC',
  cursoId: 'curso',
  moduloId: 'modulo',
  professorId: 'professor',
  alunoIds: ['aluno'],
  ativa: true,
  dias: [2, 1, 1],
  inicio: '08:10',
  fim: '09:00',
};

test('recupera grade e matrículas legadas e mantém autorização de aula', () => {
  expect(classMeetings(legacyClass).map(({ dia }) => dia)).toEqual([1, 2]);
  expect(enrollments(legacyClass)).toEqual([
    { alunoId: 'aluno', turmaId: 'ihc', dataMatricula: null },
  ]);
  expect(teaches(legacyClass, { id: 'professor', nome: 'Professor', perfil: 'professor' })).toBe(
    true,
  );
  expect(
    teaches(legacyClass, { id: 'professor', nome: 'Coordenação', perfil: 'coordenacao' }),
  ).toBe(false);
});

test('valida data de aula e usa os horários do dia e o padrão legado', () => {
  const monday = '2026-04-27';
  const wednesday = '2026-04-29';
  const group = { ...legacyClass, horarios: [{ dia: 1, inicio: '08:00', fim: '09:30' }] };
  expect(lessonDurationMinutes(group, monday)).toBe(90);
  expect(lessonDurationMinutes(group, wednesday)).toBe(50);
  expect(lessonDateIssue(group, '2026-02-30')).toMatch(/data válida/);
  expect(lessonDateIssue(group, wednesday)).toMatch(/dias de aula/);
  expect(lessonDateIssue(group, wednesday, { turmaId: group.id, data: wednesday })).toBeNull();
  expect(
    isLessonTaught({ turmaId: group.id, data: monday }, { ihc: { [monday]: { aluno: null } } }),
  ).toBe(false);
  expect(
    isLessonTaught({ turmaId: group.id, data: monday }, { ihc: { [monday]: { aluno: 'falta' } } }),
  ).toBe(true);
});

test('inclui aulas fora da grade e somente os dias do mês selecionado', () => {
  const columns = attendanceColumns(2024, 2, [1], new Set(['2024-02-29', '2024-03-01']));
  expect(columns.map(({ date }) => date)).toEqual([
    '2024-02-05',
    '2024-02-12',
    '2024-02-19',
    '2024-02-26',
    '2024-02-29',
  ]);
});

test('a chamada envia apenas mudanças e preserva remoções explícitas', () => {
  const date = '2026-04-27';
  const saved = { [date]: { primeiro: 'presente', segundo: 'falta' } } as const;
  const draft = { [date]: { primeiro: null, segundo: 'falta' } } as const;
  expect(attendanceMark(saved, draft, date, 'primeiro')).toBeNull();
  expect(attendanceMark(saved, {}, date, 'segundo')).toBe('falta');
  expect(nextAttendance(nextAttendance(nextAttendance(null)))).toBeNull();
  expect(attendanceChanges(saved, draft)).toEqual({ [date]: { primeiro: null } });
});

test('retorno valida destinos e preserva parâmetros de rotas legadas', () => {
  expect(internalReturn('/presencas.html?turma=ihc')).toBe('/presencas?turma=ihc');
  expect(internalReturn('/turmas/ihc/registros/aula/avaliacoes')).toBe(
    '/turmas/ihc/registros/aula/avaliacoes',
  );
  expect(internalReturn('/pagina-inexistente')).toBeUndefined();
  expect(safeReturn('//example.invalid')).toBe('/turmas');
});
