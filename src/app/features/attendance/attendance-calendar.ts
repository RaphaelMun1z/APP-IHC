import type { AttendanceMark } from '../../domain/models';
import { localDate } from '../../shared/utils/dates';

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });

interface AttendanceColumn {
  readonly date: string;
  readonly day: string;
  readonly number: string;
  readonly isToday: boolean;
}
export function attendanceColumns(
  year: number,
  month: number,
  days: readonly number[],
  lessonDates: ReadonlySet<string>,
): AttendanceColumn[] {
  const result: AttendanceColumn[] = [];
  const count = new Date(year, month, 0).getDate();
  const today = localDate();
  for (let day = 1; day <= count; day++) {
    const date = new Date(year, month - 1, day, 12);
    const value = localDate(date);
    if (days.includes(date.getDay()) || lessonDates.has(value))
      result.push({
        date: value,
        day: weekday.format(date).replace('.', ''),
        number: String(day).padStart(2, '0'),
        isToday: value === today,
      });
  }
  return result;
}
export function nextAttendance(mark: AttendanceMark): AttendanceMark {
  return mark === null ? 'presente' : mark === 'presente' ? 'falta' : null;
}
