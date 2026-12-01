import { ConflictException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import { AttendanceService } from './attendance.service.js';
import type { AttendanceEntity } from './entities/attendance.entity.js';
import type { AppEnv } from '../config/env.schema.js';
import type { EmployeeEntity } from '../employees/entities/employee.entity.js';
import type { HolidaysService } from '../holidays/holidays.service.js';
import type { WorkScheduleEntity } from '../schedules/entities/work-schedule.entity.js';

describe('AttendanceService', () => {
  const mockConfig = {
    get: vi.fn().mockReturnValue('Asia/Vientiane'),
  } as unknown as ConfigService<AppEnv, true>;

  const mockHolidays = {
    isHoliday: vi.fn().mockResolvedValue(false),
  } as unknown as HolidaysService;

  it('blocks clock-in when employee is on approved leave for the date', async () => {
    const attendanceRepo = {
      findOne: vi.fn().mockResolvedValue({
        id: '10',
        employeeId: 5,
        workDate: '2026-11-30',
        clockInAt: null,
        status: 'OnLeave',
      }),
    } as unknown as Repository<AttendanceEntity>;

    const employeesRepo = {
      findOne: vi.fn().mockResolvedValue({
        id: 5,
        employmentStatus: 'Active',
        schedule: {
          id: 1,
          startTime: '08:00:00',
          endTime: '17:00:00',
          crossesMidnight: false,
          graceMinutes: 15,
          breakMinutes: 60,
          isActive: true,
        },
      }),
    } as unknown as Repository<EmployeeEntity>;

    const schedulesRepo = {} as unknown as Repository<WorkScheduleEntity>;

    const service = new AttendanceService(
      attendanceRepo,
      employeesRepo,
      schedulesRepo,
      mockHolidays,
      mockConfig,
    );

    await expect(
      service.clockIn(5, {}, new Date('2026-11-30T01:05:00.000Z')),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('clocks out an open night-shift record from yesterday and calculates workedMinutes', async () => {
    const nightClockIn = new Date('2026-11-30T15:00:00.000Z'); // 22:00 local Nov 30
    const morningClockOut = new Date('2026-11-30T23:00:00.000Z'); // 06:00 local Dec 1 (480m raw - 60m break = 420m)

    const openRecord = {
      id: '99',
      employeeId: 5,
      scheduleId: 2,
      workDate: '2026-11-30',
      clockInAt: nightClockIn,
      clockOutAt: null,
      status: 'Present',
      lateMinutes: 0,
      workedMinutes: 0,
      notes: null,
      createdAt: nightClockIn,
      updatedAt: nightClockIn,
      schedule: {
        id: 2,
        name: 'Night Shift',
        startTime: '22:00:00',
        endTime: '06:00:00',
        crossesMidnight: true,
        graceMinutes: 10,
        breakMinutes: 60,
      },
    };

    const updateMock = vi.fn().mockResolvedValue({ affected: 1 });
    const attendanceRepo = {
      findOne: vi
        .fn()
        .mockResolvedValueOnce(openRecord)
        .mockResolvedValueOnce({
          ...openRecord,
          clockOutAt: morningClockOut,
          workedMinutes: 420,
        }),
      update: updateMock,
    } as unknown as Repository<AttendanceEntity>;

    const service = new AttendanceService(
      attendanceRepo,
      {} as unknown as Repository<EmployeeEntity>,
      {} as unknown as Repository<WorkScheduleEntity>,
      mockHolidays,
      mockConfig,
    );

    const result = await service.clockOut(5, { notes: 'Completed shift' }, morningClockOut);
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ id: '99' }),
      expect.objectContaining({
        clockOutAt: morningClockOut,
        workedMinutes: 420,
        notes: 'Completed shift',
      }),
    );
    expect(result.workedMinutes).toBe(420);
  });
});
