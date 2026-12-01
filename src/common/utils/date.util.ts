export interface ZonedDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateStr: string;
}

export interface ShiftScheduleInput {
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  graceMinutes: number;
  breakMinutes: number;
}

export interface HolidayCheckItem {
  holidayDate: string;
  isRecurring: boolean;
}

export function getZonedParts(date: Date, timeZone: string): ZonedDateTimeParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour);
  const minute = Number(map.minute);
  const second = Number(map.second);
  const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return { year, month, day, hour, minute, second, dateStr };
}

export function formatDateInTimeZone(date: Date, timeZone: string): string {
  return getZonedParts(date, timeZone).dateStr;
}

export function parseDateOnlyUtcMs(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date: ${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${dateStr}`);
  }
  return ms;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const ms = parseDateOnlyUtcMs(dateStr) + days * 86_400_000;
  const d = new Date(ms);
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function diffCalendarDays(fromDateStr: string, toDateStr: string): number {
  return Math.round((parseDateOnlyUtcMs(toDateStr) - parseDateOnlyUtcMs(fromDateStr)) / 86_400_000);
}

export function parseTimeToMinutes(timeStr: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(timeStr);
  if (!match) {
    throw new Error(`Invalid HH:mm[:ss] time: ${timeStr}`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Resolves the logical work_date for a clock-in timestamp.
 * For night shifts that cross midnight (e.g. 22:00 -> 06:00), clocking in after midnight
 * but before end_time belongs to the previous calendar date's shift.
 */
export function resolveClockInWorkDate(
  clockInAt: Date,
  timeZone: string,
  schedule: ShiftScheduleInput | null,
): string {
  const parts = getZonedParts(clockInAt, timeZone);
  if (!schedule || !schedule.crossesMidnight) {
    return parts.dateStr;
  }

  const clockMinutes = parts.hour * 60 + parts.minute;
  const endMinutes = parseTimeToMinutes(schedule.endTime);
  if (clockMinutes < endMinutes) {
    return addDaysToDateStr(parts.dateStr, -1);
  }
  return parts.dateStr;
}

export function calculateClockInMetrics(
  workDate: string,
  clockInAt: Date,
  timeZone: string,
  schedule: ShiftScheduleInput | null,
): { lateMinutes: number; status: 'Present' | 'Late' } {
  if (!schedule) {
    return { lateMinutes: 0, status: 'Present' };
  }

  const parts = getZonedParts(clockInAt, timeZone);
  const dayOffset = diffCalendarDays(workDate, parts.dateStr);
  const clockInMinutesFromWorkDate = dayOffset * 1440 + parts.hour * 60 + parts.minute;
  const allowedStartMinutes = parseTimeToMinutes(schedule.startTime) + schedule.graceMinutes;
  const lateMinutes = Math.max(0, clockInMinutesFromWorkDate - allowedStartMinutes);

  return {
    lateMinutes,
    status: lateMinutes > 0 ? 'Late' : 'Present',
  };
}

export function calculateWorkedMinutes(
  clockInAt: Date,
  clockOutAt: Date,
  schedule: ShiftScheduleInput | null,
): number {
  const rawMinutes = Math.floor((clockOutAt.getTime() - clockInAt.getTime()) / 60_000);
  if (rawMinutes <= 0) {
    return 0;
  }
  const breakMinutes = schedule?.breakMinutes ?? 0;
  // Deduct break time when total elapsed work exceeds 4 hours (half-day threshold)
  const deduction = rawMinutes > 240 ? breakMinutes : 0;
  return Math.max(0, rawMinutes - deduction);
}

export function enumerateDatesInclusive(startDate: string, endDate: string): string[] {
  const startMs = parseDateOnlyUtcMs(startDate);
  const endMs = parseDateOnlyUtcMs(endDate);
  if (endMs < startMs) {
    return [];
  }
  const dates: string[] = [];
  for (let ms = startMs; ms <= endMs; ms += 86_400_000) {
    const d = new Date(ms);
    dates.push(
      `${String(d.getUTCFullYear()).padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`,
    );
  }
  return dates;
}

export function isWeekendDate(dateStr: string): boolean {
  const dayOfWeek = new Date(parseDateOnlyUtcMs(dateStr)).getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}

export function isHolidayDate(dateStr: string, holidays: ReadonlyArray<HolidayCheckItem>): boolean {
  const monthDay = dateStr.slice(5); // MM-DD
  return holidays.some(
    (h) => h.holidayDate === dateStr || (h.isRecurring && h.holidayDate.slice(5) === monthDay),
  );
}

export function countWorkingLeaveDays(
  startDate: string,
  endDate: string,
  holidays: ReadonlyArray<HolidayCheckItem>,
  isHalfDay = false,
): number {
  const dates = enumerateDatesInclusive(startDate, endDate);
  const workingDates = dates.filter((d) => !isWeekendDate(d) && !isHolidayDate(d, holidays));
  if (workingDates.length === 0) {
    return 0;
  }
  if (isHalfDay) {
    return 0.5;
  }
  return workingDates.length;
}
