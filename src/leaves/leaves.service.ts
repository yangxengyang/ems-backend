import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { AttendanceEntity } from '../attendance/entities/attendance.entity.js';
import {
  countWorkingLeaveDays,
  enumerateDatesInclusive,
  formatDateInTimeZone,
  isHolidayDate,
  isWeekendDate,
} from '../common/utils/date.util.js';
import {
  decimalToNumber,
  fromTenthsToDecimalString,
  numberToDecimalString,
  toTenths,
} from '../common/utils/decimal.util.js';
import type { AppEnv } from '../config/env.schema.js';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { HolidaysService } from '../holidays/holidays.service.js';
import { LeaveBalanceEntity } from '../leave-balances/entities/leave-balance.entity.js';
import { LeaveTypeEntity } from '../leave-types/entities/leave-type.entity.js';
import { ROLE_NAMES } from '../roles/role-names.js';
import { LeaveRequestEntity, type LeaveRequestStatus } from './entities/leave-request.entity.js';
import type {
  CreateLeaveRequestInput,
  ListLeaveRequestsQuery,
  ListMyLeaveRequestsQuery,
  ReviewLeaveRequestInput,
} from './leaves.schemas.js';

export interface LeaveRequestResponse {
  id: string;
  employeeId: number;
  employeeCode: string | null;
  employeeName: string | null;
  leaveTypeId: number;
  leaveTypeCode: string | null;
  leaveTypeName: string | null;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string | null;
  status: LeaveRequestStatus;
  reviewedBy: number | null;
  reviewerEmail: string | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class LeavesService {
  private readonly timeZone: string;

  constructor(
    @InjectRepository(LeaveRequestEntity)
    private readonly requestsRepo: Repository<LeaveRequestEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly holidaysService: HolidaysService,
    config: ConfigService<AppEnv, true>,
  ) {
    this.timeZone = config.get('APP_TIMEZONE', { infer: true });
  }

  private toResponse(row: LeaveRequestEntity): LeaveRequestResponse {
    return {
      id: String(row.id),
      employeeId: row.employeeId,
      employeeCode: row.employee?.employeeCode ?? null,
      employeeName: row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : null,
      leaveTypeId: row.leaveTypeId,
      leaveTypeCode: row.leaveType?.code ?? null,
      leaveTypeName: row.leaveType?.name ?? null,
      startDate: row.startDate,
      endDate: row.endDate,
      totalDays: decimalToNumber(row.totalDays),
      reason: row.reason,
      status: row.status,
      reviewedBy: row.reviewedBy,
      reviewerEmail: row.reviewer?.email ?? null,
      reviewedAt: row.reviewedAt,
      reviewNote: row.reviewNote,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async findOne(id: string): Promise<LeaveRequestResponse> {
    const row = await this.requestsRepo.findOne({
      where: { id },
      relations: { employee: true, leaveType: true, reviewer: true },
    });
    if (!row) {
      throw new NotFoundException(`Leave request #${id} not found`);
    }
    return this.toResponse(row);
  }

  async findOneAuthorized(id: string, user: AuthenticatedUser): Promise<LeaveRequestResponse> {
    const item = await this.findOne(id);
    const canViewAll =
      user.roleName === ROLE_NAMES.ADMIN ||
      user.roleName === ROLE_NAMES.HR ||
      user.roleName === ROLE_NAMES.MANAGER;
    if (!canViewAll && item.employeeId !== user.employeeId) {
      throw new NotFoundException(`Leave request #${id} not found`);
    }
    return item;
  }

  async list(
    query: ListLeaveRequestsQuery,
  ): Promise<{ items: LeaveRequestResponse[]; nextCursor: string | null }> {
    const qb = this.requestsRepo
      .createQueryBuilder('lr')
      .leftJoinAndSelect('lr.employee', 'employee')
      .leftJoinAndSelect('lr.leaveType', 'leaveType')
      .leftJoinAndSelect('lr.reviewer', 'reviewer');

    if (query.after !== undefined) {
      qb.andWhere('lr.id > :after', { after: query.after });
    }
    if (query.employeeId !== undefined) {
      qb.andWhere('lr.employee_id = :employeeId', { employeeId: query.employeeId });
    }
    if (query.departmentId !== undefined) {
      qb.andWhere('employee.department_id = :departmentId', {
        departmentId: query.departmentId,
      });
    }
    if (query.leaveTypeId !== undefined) {
      qb.andWhere('lr.leave_type_id = :leaveTypeId', { leaveTypeId: query.leaveTypeId });
    }
    if (query.status !== undefined) {
      qb.andWhere('lr.status = :status', { status: query.status });
    }
    if (query.startDate !== undefined) {
      qb.andWhere('lr.end_date >= :startDate', { startDate: query.startDate });
    }
    if (query.endDate !== undefined) {
      qb.andWhere('lr.start_date <= :endDate', { endDate: query.endDate });
    }

    const rows = await qb
      .orderBy('lr.id', 'ASC')
      .take(query.limit + 1)
      .getMany();

    const slice = rows.slice(0, query.limit);
    const items = slice.map((r) => this.toResponse(r));
    const nextCursor = rows.length > query.limit ? items[items.length - 1].id : null;
    return { items, nextCursor };
  }

  async listMine(
    employeeId: number | null,
    query: ListMyLeaveRequestsQuery,
  ): Promise<{ items: LeaveRequestResponse[]; nextCursor: string | null }> {
    if (!employeeId) {
      throw new ForbiddenException('Your user account is not linked to an employee profile');
    }
    return this.list({ ...query, employeeId });
  }

  private async getOrCreateLockedBalance(
    manager: EntityManager,
    employeeId: number,
    leaveType: LeaveTypeEntity,
    leaveYear: number,
  ): Promise<LeaveBalanceEntity> {
    const balanceRepo = manager.getRepository(LeaveBalanceEntity);
    let balance = await balanceRepo
      .createQueryBuilder('lb')
      .setLock('pessimistic_write')
      .where(
        'lb.employee_id = :employeeId AND lb.leave_type_id = :leaveTypeId AND lb.leave_year = :leaveYear',
        { employeeId, leaveTypeId: leaveType.id, leaveYear },
      )
      .getOne();

    if (!balance) {
      await balanceRepo.save(
        balanceRepo.create({
          employeeId,
          leaveTypeId: leaveType.id,
          leaveYear,
          allocatedDays: leaveType.defaultDays,
          usedDays: '0.0',
          pendingDays: '0.0',
        }),
      );
      balance = await balanceRepo
        .createQueryBuilder('lb')
        .setLock('pessimistic_write')
        .where(
          'lb.employee_id = :employeeId AND lb.leave_type_id = :leaveTypeId AND lb.leave_year = :leaveYear',
          { employeeId, leaveTypeId: leaveType.id, leaveYear },
        )
        .getOneOrFail();
    }

    return balance;
  }

  private async syncApprovedLeaveAttendance(
    manager: EntityManager,
    employee: EmployeeEntity,
    startDate: string,
    endDate: string,
    totalDaysTenths: number,
    holidays: ReadonlyArray<{ holidayDate: string; isRecurring: boolean }>,
  ): Promise<void> {
    const attendanceRepo = manager.getRepository(AttendanceEntity);
    const statusToSet = totalDaysTenths === 5 && startDate === endDate ? 'HalfDay' : 'OnLeave';
    const dates = enumerateDatesInclusive(startDate, endDate).filter(
      (d) => !isWeekendDate(d) && !isHolidayDate(d, holidays),
    );

    for (const workDate of dates) {
      const existing = await attendanceRepo.findOne({
        where: { employeeId: employee.id, workDate },
      });
      if (!existing) {
        await attendanceRepo.save(
          attendanceRepo.create({
            employeeId: employee.id,
            scheduleId: employee.scheduleId,
            workDate,
            clockInAt: null,
            clockOutAt: null,
            status: statusToSet,
            lateMinutes: 0,
            workedMinutes: 0,
            notes: 'Approved leave',
          }),
        );
      } else if (!existing.clockInAt) {
        await attendanceRepo.update(
          { id: existing.id },
          { status: statusToSet, notes: existing.notes ?? 'Approved leave' },
        );
      }
    }
  }

  async submit(
    employeeId: number | null,
    input: CreateLeaveRequestInput,
  ): Promise<LeaveRequestResponse> {
    if (!employeeId) {
      throw new ForbiddenException('Your user account is not linked to an employee profile');
    }
    if (input.endDate < input.startDate) {
      throw new BadRequestException('endDate cannot be earlier than startDate');
    }
    if (input.isHalfDay && input.startDate !== input.endDate) {
      throw new BadRequestException('Half-day leave requires startDate and endDate to be identical');
    }

    const startYear = Number(input.startDate.slice(0, 4));
    const endYear = Number(input.endDate.slice(0, 4));
    if (startYear !== endYear) {
      throw new BadRequestException(
        'Cross-year leave requests must be submitted separately per calendar year',
      );
    }

    const holidays = await this.holidaysService.findForDateRange(input.startDate, input.endDate);
    const totalDays = countWorkingLeaveDays(
      input.startDate,
      input.endDate,
      holidays,
      input.isHalfDay,
    );

    if (totalDays <= 0) {
      throw new BadRequestException(
        'Selected date range contains no working days (only weekends or public holidays)',
      );
    }

    const requiredTenths = toTenths(totalDays);
    let createdId = '';

    await this.dataSource.transaction(async (manager) => {
      const employee = await manager.getRepository(EmployeeEntity).findOneBy({ id: employeeId });
      if (!employee || employee.employmentStatus !== 'Active') {
        throw new ForbiddenException('Only active employees can submit leave requests');
      }

      const leaveType = await manager
        .getRepository(LeaveTypeEntity)
        .findOneBy({ id: input.leaveTypeId });
      if (!leaveType || !leaveType.isActive) {
        throw new NotFoundException(`Active leave type #${input.leaveTypeId} not found`);
      }

      // Check overlapping Pending or Approved requests
      const overlapping = await manager
        .getRepository(LeaveRequestEntity)
        .createQueryBuilder('lr')
        .setLock('pessimistic_read')
        .where('lr.employee_id = :employeeId', { employeeId })
        .andWhere('lr.status IN (:...statuses)', { statuses: ['Pending', 'Approved'] })
        .andWhere('lr.start_date <= :endDate AND lr.end_date >= :startDate', {
          startDate: input.startDate,
          endDate: input.endDate,
        })
        .getOne();

      if (overlapping) {
        throw new ConflictException(
          `Leave request overlaps with an existing ${overlapping.status.toLowerCase()} leave (${overlapping.startDate} to ${overlapping.endDate})`,
        );
      }

      const balance = await this.getOrCreateLockedBalance(
        manager,
        employeeId,
        leaveType,
        startYear,
      );

      const allocatedTenths = toTenths(balance.allocatedDays);
      const usedTenths = toTenths(balance.usedDays);
      const pendingTenths = toTenths(balance.pendingDays);
      const availableTenths = allocatedTenths - usedTenths - pendingTenths;

      // Enforce quota for paid leave types (or unpaid types that explicitly have an allocated cap > 0)
      if ((leaveType.isPaid || allocatedTenths > 0) && availableTenths < requiredTenths) {
        throw new BadRequestException(
          `Insufficient leave balance: requested ${totalDays} day(s), available ${Math.max(0, availableTenths) / 10} day(s)`,
        );
      }

      const autoApprove = !leaveType.requiresApproval;
      const status: LeaveRequestStatus = autoApprove ? 'Approved' : 'Pending';

      if (autoApprove) {
        await manager.getRepository(LeaveBalanceEntity).update(
          { id: balance.id },
          { usedDays: fromTenthsToDecimalString(usedTenths + requiredTenths) },
        );
      } else {
        await manager.getRepository(LeaveBalanceEntity).update(
          { id: balance.id },
          { pendingDays: fromTenthsToDecimalString(pendingTenths + requiredTenths) },
        );
      }

      const reqRepo = manager.getRepository(LeaveRequestEntity);
      const saved = await reqRepo.save(
        reqRepo.create({
          employeeId,
          leaveTypeId: leaveType.id,
          startDate: input.startDate,
          endDate: input.endDate,
          totalDays: numberToDecimalString(totalDays),
          reason: input.reason ?? null,
          status,
          reviewedBy: null,
          reviewedAt: autoApprove ? new Date() : null,
          reviewNote: autoApprove ? 'Auto-approved by leave type policy' : null,
        }),
      );
      createdId = saved.id;

      if (autoApprove) {
        await this.syncApprovedLeaveAttendance(
          manager,
          employee,
          input.startDate,
          input.endDate,
          requiredTenths,
          holidays,
        );
      }
    });

    return this.findOne(createdId);
  }

  async approve(
    id: string,
    reviewer: AuthenticatedUser,
    input: ReviewLeaveRequestInput,
  ): Promise<LeaveRequestResponse> {
    await this.dataSource.transaction(async (manager) => {
      const reqRepo = manager.getRepository(LeaveRequestEntity);
      const request = await reqRepo
        .createQueryBuilder('lr')
        .setLock('pessimistic_write')
        .where('lr.id = :id', { id })
        .getOne();

      if (!request) {
        throw new NotFoundException(`Leave request #${id} not found`);
      }
      if (request.status !== 'Pending') {
        throw new ConflictException(`Cannot approve a leave request in '${request.status}' status`);
      }
      if (request.employeeId === reviewer.employeeId && reviewer.roleName !== ROLE_NAMES.ADMIN) {
        throw new ForbiddenException('You cannot approve your own leave request');
      }

      const leaveType = await manager
        .getRepository(LeaveTypeEntity)
        .findOneByOrFail({ id: request.leaveTypeId });
      const employee = await manager
        .getRepository(EmployeeEntity)
        .findOneByOrFail({ id: request.employeeId });

      const leaveYear = Number(request.startDate.slice(0, 4));
      const balance = await this.getOrCreateLockedBalance(
        manager,
        request.employeeId,
        leaveType,
        leaveYear,
      );

      const reqTenths = toTenths(request.totalDays);
      const nextPending = Math.max(0, toTenths(balance.pendingDays) - reqTenths);
      const nextUsed = toTenths(balance.usedDays) + reqTenths;

      await manager.getRepository(LeaveBalanceEntity).update(
        { id: balance.id },
        {
          pendingDays: fromTenthsToDecimalString(nextPending),
          usedDays: fromTenthsToDecimalString(nextUsed),
        },
      );

      await reqRepo.update(
        { id: request.id, status: 'Pending' },
        {
          status: 'Approved',
          reviewedBy: reviewer.id,
          reviewedAt: new Date(),
          reviewNote: input.reviewNote ?? null,
        },
      );

      const holidays = await this.holidaysService.findForDateRange(
        request.startDate,
        request.endDate,
      );
      await this.syncApprovedLeaveAttendance(
        manager,
        employee,
        request.startDate,
        request.endDate,
        reqTenths,
        holidays,
      );
    });

    return this.findOne(id);
  }

  async reject(
    id: string,
    reviewer: AuthenticatedUser,
    input: ReviewLeaveRequestInput,
  ): Promise<LeaveRequestResponse> {
    await this.dataSource.transaction(async (manager) => {
      const reqRepo = manager.getRepository(LeaveRequestEntity);
      const request = await reqRepo
        .createQueryBuilder('lr')
        .setLock('pessimistic_write')
        .where('lr.id = :id', { id })
        .getOne();

      if (!request) {
        throw new NotFoundException(`Leave request #${id} not found`);
      }
      if (request.status !== 'Pending') {
        throw new ConflictException(`Cannot reject a leave request in '${request.status}' status`);
      }
      if (request.employeeId === reviewer.employeeId && reviewer.roleName !== ROLE_NAMES.ADMIN) {
        throw new ForbiddenException('You cannot review your own leave request');
      }

      const leaveType = await manager
        .getRepository(LeaveTypeEntity)
        .findOneByOrFail({ id: request.leaveTypeId });
      const leaveYear = Number(request.startDate.slice(0, 4));
      const balance = await this.getOrCreateLockedBalance(
        manager,
        request.employeeId,
        leaveType,
        leaveYear,
      );

      const reqTenths = toTenths(request.totalDays);
      const nextPending = Math.max(0, toTenths(balance.pendingDays) - reqTenths);

      await manager.getRepository(LeaveBalanceEntity).update(
        { id: balance.id },
        { pendingDays: fromTenthsToDecimalString(nextPending) },
      );

      await reqRepo.update(
        { id: request.id, status: 'Pending' },
        {
          status: 'Rejected',
          reviewedBy: reviewer.id,
          reviewedAt: new Date(),
          reviewNote: input.reviewNote ?? null,
        },
      );
    });

    return this.findOne(id);
  }

  async cancel(
    id: string,
    caller: AuthenticatedUser,
    input: ReviewLeaveRequestInput,
  ): Promise<LeaveRequestResponse> {
    const todayStr = formatDateInTimeZone(new Date(), this.timeZone);
    const isHrOrAdmin =
      caller.roleName === ROLE_NAMES.ADMIN || caller.roleName === ROLE_NAMES.HR;

    await this.dataSource.transaction(async (manager) => {
      const reqRepo = manager.getRepository(LeaveRequestEntity);
      const request = await reqRepo
        .createQueryBuilder('lr')
        .setLock('pessimistic_write')
        .where('lr.id = :id', { id })
        .getOne();

      if (!request) {
        throw new NotFoundException(`Leave request #${id} not found`);
      }

      if (!isHrOrAdmin && request.employeeId !== caller.employeeId) {
        throw new NotFoundException(`Leave request #${id} not found`);
      }

      if (request.status !== 'Pending' && request.status !== 'Approved') {
        throw new ConflictException(`Cannot cancel a leave request in '${request.status}' status`);
      }

      if (request.status === 'Approved' && !isHrOrAdmin && request.startDate <= todayStr) {
        throw new BadRequestException(
          'Approved leave that has already started can only be cancelled by HR or Admin',
        );
      }

      const leaveType = await manager
        .getRepository(LeaveTypeEntity)
        .findOneByOrFail({ id: request.leaveTypeId });
      const leaveYear = Number(request.startDate.slice(0, 4));
      const balance = await this.getOrCreateLockedBalance(
        manager,
        request.employeeId,
        leaveType,
        leaveYear,
      );

      const reqTenths = toTenths(request.totalDays);

      if (request.status === 'Pending') {
        const nextPending = Math.max(0, toTenths(balance.pendingDays) - reqTenths);
        await manager.getRepository(LeaveBalanceEntity).update(
          { id: balance.id },
          { pendingDays: fromTenthsToDecimalString(nextPending) },
        );
      } else {
        const nextUsed = Math.max(0, toTenths(balance.usedDays) - reqTenths);
        await manager.getRepository(LeaveBalanceEntity).update(
          { id: balance.id },
          { usedDays: fromTenthsToDecimalString(nextUsed) },
        );

        await manager
          .getRepository(AttendanceEntity)
          .createQueryBuilder()
          .delete()
          .where('employee_id = :employeeId', { employeeId: request.employeeId })
          .andWhere('work_date BETWEEN :startDate AND :endDate', {
            startDate: request.startDate,
            endDate: request.endDate,
          })
          .andWhere('clock_in_at IS NULL')
          .andWhere('status IN (:...statuses)', { statuses: ['OnLeave', 'HalfDay'] })
          .execute();
      }

      await reqRepo.update(
        { id: request.id },
        {
          status: 'Cancelled',
          reviewNote: input.reviewNote ?? request.reviewNote,
        },
      );
    });

    return this.findOne(id);
  }
}
