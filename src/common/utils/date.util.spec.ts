import {
  calculateClockInMetrics,
  calculateWorkedMinutes,
  countWorkingLeaveDays,
  resolveClockInWorkDate,
  type ShiftScheduleInput,
} from './date.util.js';

const dayShift: ShiftScheduleInput = {
  startTime: '08:00:00',
  endTime: '17:00:00',
  crossesMidnight: false,
  graceMinutes: 15,
  breakMinutes: 60,
};

const nightShift: ShiftScheduleInput = {
  startTime: '22:00:00',
  endTime: '06:00:00',
  crossesMidnight: true,
  graceMinutes: 10,
  breakMinutes: 60,
};

describe('date.util', () => {
  describe('day shift calculations (Asia/Vientiane UTC+07:00)', () => {
    it('marks Present with 0 lateMinutes when within grace period', () => {
      // 2026-11-30 08:12 Asia/Vientiane = 01:12 UTC
      const clockIn = new Date('2026-11-30T01:12:00.000Z');
      const workDate = resolveClockInWorkDate(clockIn, 'Asia/Vientiane', dayShift);
      expect(workDate).toBe('2026-11-30');

      const metrics = calculateClockInMetrics(workDate, clockIn, 'Asia/Vientiane', dayShift);
      expect(metrics).toEqual({ lateMinutes: 0, status: 'Present' });
    });

    it('marks Late when exceeding start_time + grace_minutes', () => {
      // 2026-11-30 08:25 Asia/Vientiane -> 10 mins past 08:15 allowed threshold
      const clockIn = new Date('2026-11-30T01:25:00.000Z');
      const metrics = calculateClockInMetrics('2026-11-30', clockIn, 'Asia/Vientiane', dayShift);
      expect(metrics).toEqual({ lateMinutes: 10, status: 'Late' });
    });

    it('calculates workedMinutes deducting break for full shift and preserving short shifts', () => {
      const inAt = new Date('2026-11-30T01:00:00.000Z'); // 08:00
      const outFull = new Date('2026-11-30T10:00:00.000Z'); // 17:00 (540m - 60m = 480m)
      expect(calculateWorkedMinutes(inAt, outFull, dayShift)).toBe(480);

      const outHalf = new Date('2026-11-30T05:00:00.000Z'); // 12:00 (240m -> no break deducted)
      expect(calculateWorkedMinutes(inAt, outHalf, dayShift)).toBe(240);
    });
  });

  describe('night shift crossing midnight', () => {
    it('assigns after-midnight clock-in before shift end to previous work_date', () => {
      // 2026-12-01 00:15 Asia/Vientiane = 2026-11-30T17:15:00.000Z
      const clockInAfterMidnight = new Date('2026-11-30T17:15:00.000Z');
      const workDate = resolveClockInWorkDate(
        clockInAfterMidnight,
        'Asia/Vientiane',
        nightShift,
      );
      expect(workDate).toBe('2026-11-30');

      const metrics = calculateClockInMetrics(
        workDate,
        clockInAfterMidnight,
        'Asia/Vientiane',
        nightShift,
      );
      // Shift start 22:00 + 10m grace = 22:10; 00:15 next day is 125 mins past 22:10
      expect(metrics).toEqual({ lateMinutes: 125, status: 'Late' });
    });
  });

  describe('countWorkingLeaveDays', () => {
    it('excludes weekends and both one-off and recurring holidays', () => {
      // 2026-11-30 (Mon) through 2026-12-06 (Sun): Mon-Fri = 5 weekdays
      // 2026-12-02 is Lao National Day (recurring from 2020-12-02)
      const holidays = [
        { holidayDate: '2020-12-02', isRecurring: true },
        { holidayDate: '2026-12-04', isRecurring: false },
      ];
      const days = countWorkingLeaveDays('2026-11-30', '2026-12-06', holidays, false);
      expect(days).toBe(3);
    });

    it('returns 0.5 for valid working half-day and 0 on a holiday/weekend', () => {
      const holidays = [{ holidayDate: '2026-12-02', isRecurring: true }];
      expect(countWorkingLeaveDays('2026-11-30', '2026-11-30', holidays, true)).toBe(0.5);
      expect(countWorkingLeaveDays('2026-12-02', '2026-12-02', holidays, true)).toBe(0);
      expect(countWorkingLeaveDays('2026-12-05', '2026-12-05', holidays, true)).toBe(0); // Saturday
    });
  });
});
