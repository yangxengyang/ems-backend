import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { DataSource, Repository } from 'typeorm';
import { AttendanceEntity } from '../attendance/entities/attendance.entity.js';
import type { AppEnv } from '../config/env.schema.js';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import type { HolidaysService } from '../holidays/holidays.service.js';
import { LeaveBalanceEntity } from '../leave-balances/entities/leave-balance.entity.js';
import { LeaveTypeEntity } from '../leave-types/entities/leave-type.entity.js';
import { LeaveRequestEntity } from './entities/leave-request.entity.js';
import { LeavesService } from './leaves.service.js';

describe('LeavesService', () => {
  const mockConfig = {
    get: vi.fn().mockReturnValue('Asia/Vientiane'),
  } as unknown as ConfigService<AppEnv, true>;

  const mockHolidays = {
    findForDateRange: vi.fn().mockResolvedValue([]),
  } as unknown as HolidaysService;

  it('rejects leave submission when requested days exceed available balance', async () => {
    const balanceState = {
      id: 1,
      employeeId: 10,
      leaveTypeId: 1,
      leaveYear: 2026,
      allocatedDays: '5.0',
      usedDays: '3.0',
      pendingDays: '1.0', // only 1.0 day left!
    };

    const mockManager = {
      getRepository: vi.fn((entity) => {
        if (entity === EmployeeEntity) {
          return { findOneBy: vi.fn().mockResolvedValue({ id: 10, employmentStatus: 'Active' }) };
        }
        if (entity === LeaveTypeEntity) {
          return {
            findOneBy: vi.fn().mockResolvedValue({
              id: 1,
              code: 'AL',
              isPaid: true,
              requiresApproval: true,
              isActive: true,
              defaultDays: '15.0',
            }),
          };
        }
        if (entity === LeaveRequestEntity) {
          return {
            createQueryBuilder: () => ({
              setLock: () => ({
                where: () => ({
                  andWhere: () => ({
                    andWhere: () => ({
                      getOne: vi.fn().mockResolvedValue(null),
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (entity === LeaveBalanceEntity) {
          return {
            createQueryBuilder: () => ({
              setLock: () => ({
                where: () => ({
                  getOne: vi.fn().mockResolvedValue(balanceState),
                }),
              }),
            }),
          };
        }
        return {};
      }),
    };

    const dataSource = {
      transaction: vi.fn(async (cb) => cb(mockManager)),
    } as unknown as DataSource;

    const service = new LeavesService(
      {} as unknown as Repository<LeaveRequestEntity>,
      dataSource,
      mockHolidays,
      mockConfig,
    );

    // Requesting 2 working days (Mon Nov 30 - Tue Dec 1) when only 1.0 is available
    await expect(
      service.submit(10, {
        leaveTypeId: 1,
        startDate: '2026-11-30',
        endDate: '2026-12-01',
        isHalfDay: false,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('prevents non-admin HR user from approving their own leave request, and moves pending -> used when authorized', async () => {
    const balanceUpdateMock = vi.fn().mockResolvedValue({ affected: 1 });
    const reqUpdateMock = vi.fn().mockResolvedValue({ affected: 1 });
    const attendanceSaveMock = vi.fn().mockResolvedValue({});

    const pendingRequest = {
      id: '55',
      employeeId: 10,
      leaveTypeId: 1,
      startDate: '2026-11-30',
      endDate: '2026-12-01',
      totalDays: '2.0',
      status: 'Pending',
    };

    const mockManager = {
      getRepository: vi.fn((entity) => {
        if (entity === LeaveRequestEntity) {
          return {
            createQueryBuilder: () => ({
              setLock: () => ({
                where: () => ({
                  getOne: vi.fn().mockResolvedValue(pendingRequest),
                }),
              }),
            }),
            update: reqUpdateMock,
          };
        }
        if (entity === LeaveTypeEntity) {
          return {
            findOneByOrFail: vi.fn().mockResolvedValue({
              id: 1,
              defaultDays: '15.0',
            }),
          };
        }
        if (entity === EmployeeEntity) {
          return {
            findOneByOrFail: vi.fn().mockResolvedValue({
              id: 10,
              scheduleId: 1,
            }),
          };
        }
        if (entity === LeaveBalanceEntity) {
          return {
            createQueryBuilder: () => ({
              setLock: () => ({
                where: () => ({
                  getOne: vi.fn().mockResolvedValue({
                    id: 7,
                    employeeId: 10,
                    leaveTypeId: 1,
                    leaveYear: 2026,
                    allocatedDays: '15.0',
                    usedDays: '1.0',
                    pendingDays: '2.0',
                  }),
                }),
              }),
            }),
            update: balanceUpdateMock,
          };
        }
        if (entity === AttendanceEntity) {
          return {
            findOne: vi.fn().mockResolvedValue(null),
            create: vi.fn((x) => x),
            save: attendanceSaveMock,
          };
        }
        return {};
      }),
    };

    const requestsRepo = {
      findOne: vi.fn().mockResolvedValue({
        ...pendingRequest,
        status: 'Approved',
        reviewedBy: 2,
        reviewedAt: new Date(),
        reviewNote: 'Approved',
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    } as unknown as Repository<LeaveRequestEntity>;

    const dataSource = {
      transaction: vi.fn(async (cb) => cb(mockManager)),
    } as unknown as DataSource;

    const service = new LeavesService(requestsRepo, dataSource, mockHolidays, mockConfig);

    // Self-approval by HR (employeeId === 10) must fail
    await expect(
      service.approve(
        '55',
        { id: 3, email: 'self@ems.local', roleId: 2, roleName: 'HR', isActive: true, employeeId: 10 },
        {},
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // Approval by another HR user succeeds and moves 2.0 days from pending -> used
    const approved = await service.approve(
      '55',
      { id: 2, email: 'hr2@ems.local', roleId: 2, roleName: 'HR', isActive: true, employeeId: 99 },
      { reviewNote: 'Approved' },
    );

    expect(balanceUpdateMock).toHaveBeenCalledWith(
      { id: 7 },
      { pendingDays: '0.0', usedDays: '3.0' },
    );
    expect(attendanceSaveMock).toHaveBeenCalledTimes(2); // Mon Nov 30 + Tue Dec 1
    expect(approved.status).toBe('Approved');
  });
});
