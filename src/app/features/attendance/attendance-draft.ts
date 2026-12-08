import type { AttendanceDay, AttendanceMark } from '../../domain/models';

type Days = Readonly<Record<string, AttendanceDay>>;

export function attendanceMark(
  saved: Days,
  draft: Days,
  date: string,
  studentId: string,
): AttendanceMark {
  const mark = draft[date]?.[studentId];
  return mark === undefined ? (saved[date]?.[studentId] ?? null) : mark;
}

export function attendanceChanges(saved: Days, draft: Days): Days {
  return Object.fromEntries(
    Object.entries(draft).flatMap(([date, day]) => {
      const marks = Object.entries(day).filter(
        ([id, mark]) => JSON.stringify(mark) !== JSON.stringify(saved[date]?.[id] ?? null),
      );
      return marks.length ? [[date, Object.fromEntries(marks)]] : [];
    }),
  );
}
