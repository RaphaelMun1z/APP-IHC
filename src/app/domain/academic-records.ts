import type {
  AttendanceData,
  ClassMeeting,
  Enrollment,
  Lesson,
  SchoolClass,
  Session,
  TeachingAssignment,
} from './models';
import { isDate } from '../shared/utils/dates';

export function classMeetings(group: SchoolClass): ClassMeeting[] {
  const meetings =
    group.horarios ??
    [...new Set(group.dias)].map((dia) => ({ dia, inicio: group.inicio, fim: group.fim }));
  return [...meetings].sort((a, b) => a.dia - b.dia);
}

export function validMeetingTime({ inicio, fim }: Pick<ClassMeeting, 'inicio' | 'fim'>): boolean {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  return time.test(inicio) && time.test(fim) && inicio < fim;
}

function classMeetingOnDate(group: SchoolClass, date: string): ClassMeeting | undefined {
  const dia = new Date(`${date}T12:00:00`).getDay();
  return classMeetings(group).find((item) => item.dia === dia);
}

export function lessonDateIssue(
  group: SchoolClass | undefined,
  date: string,
  previous?: Pick<Lesson, 'turmaId' | 'data'>,
): string | null {
  if (!isDate(date)) return 'Informe uma data válida.';
  if (!group || (previous?.turmaId === group.id && previous.data === date)) return null;
  return classMeetingOnDate(group, date)
    ? null
    : 'Escolha uma data em um dos dias de aula da turma.';
}

export function lessonDurationMinutes(group: SchoolClass, date: string): number | null {
  const meeting = classMeetingOnDate(group, date) ?? group;
  if (!validMeetingTime(meeting)) return null;
  const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  return toMinutes(meeting.fim) - toMinutes(meeting.inicio);
}

export function isLessonTaught(
  { turmaId, data }: Pick<Lesson, 'turmaId' | 'data'>,
  attendance: AttendanceData,
): boolean {
  return Object.values(attendance[turmaId]?.[data] ?? {}).some(
    (mark) =>
      mark === 'presente' || mark === 'falta' || (mark !== null && typeof mark === 'object'),
  );
}

export function enrollments(group: SchoolClass): readonly Enrollment[] {
  return (
    group.matriculas ??
    [...new Set(group.alunoIds)].map((alunoId) => ({
      alunoId,
      turmaId: group.id,
      dataMatricula: null,
    }))
  );
}

export function teachingAssignments(group: SchoolClass): readonly TeachingAssignment[] {
  return group.leciona ?? [{ professorId: group.professorId, turmaId: group.id }];
}

export function teaches(group: SchoolClass | undefined, user: Session | null): boolean {
  return (
    !!group &&
    user?.perfil === 'professor' &&
    teachingAssignments(group).some(({ professorId }) => professorId === user.id)
  );
}
