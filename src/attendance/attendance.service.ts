import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import {
  addDaysToDateStr,
  calculateClockInMetrics,
  calculateWorkedMinutes,
  formatDateInTimeZone,
  isWeekendDate,
  resolveClockInWorkDate,
} from '../common/utils/date.util.js';
import type { AppEnv } from '../config/env.schema.js';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { HolidaysService } from '../holidays/holidays.service.js';
import { WorkScheduleEntity } from '../schedules/entities/work-schedule.entity.js';
import type {
  AdminCreateAttendanceInput,
  AdminUpdateAttendanceInput,
  ClockActionInput,
  ListAttendanceQuery,
  ListMyAttendanceQuery,
} from './attendance.schemas.js';
import { AttendanceEntity, type AttendanceStatus } from './entities/attendance.entity.js';

export interface AttendanceResponse {
  id: string;
  employeeId: number;
  employeeCode: string | null;
  employeeName: string | null;
  scheduleId: number | null;
  scheduleName: string | null;
  workDate: string;
  clockInAt: Date | null;
  clockOutAt: Date | null;
  status: AttendanceStatus;
  lateMinutes: number;
  workedMinutes: number;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);
  private readonly timeZone: string;

  constructor(
    @InjectRepository(AttendanceEntity)
    private readonly attendanceRepo: Repository<AttendanceEntity>,
    @InjectRepository(EmployeeEntity)
    private readonly employeesRepo: Repository<EmployeeEntity>,
    @InjectRepository(WorkScheduleEntity)
    private readonly schedulesRepo: Repository<WorkScheduleEntity>,
    private readonly holidaysService: HolidaysService,
    config: ConfigService<AppEnv, true>,
  ) {
    this.timeZone = config.get('APP_TIMEZONE', { infer: true });
  }

  private toResponse(row: AttendanceEntity): AttendanceResponse {
    return {
      id: String(row.id),
      employeeId: row.employeeId,
      employeeCode: row.employee?.employeeCode ?? null,
      employeeName: row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : null,
      scheduleId: row.scheduleId,
      scheduleName: row.schedule?.name ?? null,
      workDate: row.workDate,
      clockInAt: row.clockInAt,
      clockOutAt: row.clockOutAt,
      status: row.status,
      lateMinutes: row.lateMinutes,
      workedMinutes: row.workedMinutes,
      notes: row.notes,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async findOne(id: string): Promise<AttendanceResponse> {
    const row = await this.attendanceRepo.findOne({
      where: { id },
      relations: { employee: true, schedule: true },
    });
    if (!row) {
      throw new NotFoundException(`Attendance record #${id} not found`);
    }
    return this.toResponse(row);
  }

  async clockIn(employeeId: number | null, input: ClockActionInput, now = new Date()) {
    if (!employeeId) {
      throw new ForbiddenException('Your user account is not linked to an employee profile');
    }

    const employee = await this.employeesRepo.findOne({
      where: { id: employeeId },
      relations: { schedule: true },
    });
    if (!employee || employee.employmentStatus !== 'Active') {
      throw new ForbiddenException('Only active employees can clock in');
    }

    const activeSchedule = employee.schedule?.isActive ? employee.schedule : null;
    const workDate = resolveClockInWorkDate(now, this.timeZone, activeSchedule);

    const existing = await this.attendanceRepo.findOne({
      where: { employeeId, workDate },
    });

    if (existing) {
      if (existing.clockInAt) {
        throw new ConflictException(`Already clocked in for work date ${workDate}`);
      }
      if (existing.status === 'OnLeave') {
        throw new ConflictException(`You have an approved leave on ${workDate}`);
      }

      const metrics = calculateClockInMetrics(workDate, now, this.timeZone, activeSchedule);
      await this.attendanceRepo.update(
        { id: existing.id },
        {
          scheduleId: activeSchedule?.id ?? existing.scheduleId,
          clockInAt: now,
          status: metrics.status,
          lateMinutes: metrics.lateMinutes,
          notes: input.notes ?? existing.notes,
        },
      );
      return this.findOne(existing.id);
    }

    const metrics = calculateClockInMetrics(workDate, now, this.timeZone, activeSchedule);

    try {
      const saved = await this.attendanceRepo.save(
        this.attendanceRepo.create({
          employeeId,
          scheduleId: activeSchedule?.id ?? null,
          workDate,
          clockInAt: now,
          clockOutAt: null,
          status: metrics.status,
          lateMinutes: metrics.lateMinutes,
          workedMinutes: 0,
          notes: input.notes ?? null,
        }),
      );
      return this.findOne(saved.id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Already clocked in for work date ${workDate}`,
      });
    }
  }

  async clockOut(employeeId: number | null, input: ClockActionInput, now = new Date()) {
    if (!employeeId) {
      throw new ForbiddenException('Your user account is not linked to an employee profile');
    }

    const todayStr = formatDateInTimeZone(now, this.timeZone);
    const yesterdayStr = addDaysToDateStr(todayStr, -1);

    // Check open clock-in across today or yesterday (supports night shifts crossing midnight)
    const openRecord = await this.attendanceRepo.findOne({
      where: {
        employeeId,
        workDate: In([todayStr, yesterdayStr]),
        clockInAt: Not(IsNull()),
        clockOutAt: IsNull(),
      },
      relations: { schedule: true },
      order: { workDate: 'DESC' },
    });

    if (!openRecord || !openRecord.clockInAt) {
      const closedToday = await this.attendanceRepo.findOne({
        where: { employeeId, workDate: todayStr },
      });
      if (closedToday?.clockOutAt) {
        throw new ConflictException(`Already clocked out for work date ${todayStr}`);
      }
      throw new BadRequestException('No active clock-in record found to clock out from');
    }

    if (now.getTime() < openRecord.clockInAt.getTime()) {
      throw new BadRequestException('Clock-out time cannot be earlier than clock-in time');
    }

    const workedMinutes = calculateWorkedMinutes(
      openRecord.clockInAt,
      now,
      openRecord.schedule ?? null,
    );

    const updatedNotes = input.notes
      ? openRecord.notes
        ? `${openRecord.notes} | ${input.notes}`
        : input.notes
      : openRecord.notes;

    const result = await this.attendanceRepo.update(
      { id: openRecord.id, clockOutAt: IsNull() },
      {
        clockOutAt: now,
        workedMinutes,
        notes: updatedNotes,
      },
    );

    if (!result.affected) {
      throw new ConflictException('Attendance record was already clocked out');
    }

    return this.findOne(openRecord.id);
  }

  async listMine(
    employeeId: number | null,
    query: ListMyAttendanceQuery,
  ): Promise<{ items: AttendanceResponse[]; nextCursor: string | null }> {
    if (!employeeId) {
      throw new ForbiddenException('Your user account is not linked to an employee profile');
    }
    return this.list({ ...query, employeeId });
  }

  async list(
    query: ListAttendanceQuery,
  ): Promise<{ items: AttendanceResponse[]; nextCursor: string | null }> {
    const qb = this.attendanceRepo
      .createQueryBuilder('att')
      .leftJoinAndSelect('att.employee', 'employee')
      .leftJoinAndSelect('att.schedule', 'schedule');

    if (query.after !== undefined) {
      qb.andWhere('att.id > :after', { after: query.after });
    }
    if (query.employeeId !== undefined) {
      qb.andWhere('att.employee_id = :employeeId', { employeeId: query.employeeId });
    }
    if (query.departmentId !== undefined) {
      qb.andWhere('employee.department_id = :departmentId', {
        departmentId: query.departmentId,
      });
    }
    if (query.startDate !== undefined) {
      qb.andWhere('att.work_date >= :startDate', { startDate: query.startDate });
    }
    if (query.endDate !== undefined) {
      qb.andWhere('att.work_date <= :endDate', { endDate: query.endDate });
    }
    if (query.status !== undefined) {
      qb.andWhere('att.status = :status', { status: query.status });
    }

    const rows = await qb
      .orderBy('att.id', 'ASC')
      .take(query.limit + 1)
      .getMany();

    const slice = rows.slice(0, query.limit);
    const items = slice.map((r) => this.toResponse(r));
    const nextCursor = rows.length > query.limit ? items[items.length - 1].id : null;
    return { items, nextCursor };
  }

  async adminCreate(input: AdminCreateAttendanceInput): Promise<AttendanceResponse> {
    const employee = await this.employeesRepo.findOne({
      where: { id: input.employeeId },
      relations: { schedule: true },
    });
    if (!employee) {
      throw new NotFoundException(`Employee #${input.employeeId} not found`);
    }

    const resolvedScheduleId =
      input.scheduleId !== undefined ? input.scheduleId : (employee.scheduleId ?? null);
    const schedule = resolvedScheduleId
      ? await this.schedulesRepo.findOneBy({ id: resolvedScheduleId })
      : null;

    const clockInAt = input.clockInAt ? new Date(input.clockInAt) : null;
    const clockOutAt = input.clockOutAt ? new Date(input.clockOutAt) : null;

    if (clockInAt && clockOutAt && clockOutAt.getTime() < clockInAt.getTime()) {
      throw new BadRequestException('clockOutAt cannot be earlier than clockInAt');
    }

    const autoClockIn = clockInAt
      ? calculateClockInMetrics(input.workDate, clockInAt, this.timeZone, schedule)
      : { lateMinutes: 0, status: 'Present' as const };
    const autoWorked =
      clockInAt && clockOutAt ? calculateWorkedMinutes(clockInAt, clockOutAt, schedule) : 0;

    try {
      const saved = await this.attendanceRepo.save(
        this.attendanceRepo.create({
          employeeId: input.employeeId,
          scheduleId: resolvedScheduleId,
          workDate: input.workDate,
          clockInAt,
          clockOutAt,
          status: input.status ?? autoClockIn.status,
          lateMinutes: input.lateMinutes ?? autoClockIn.lateMinutes,
          workedMinutes: input.workedMinutes ?? autoWorked,
          notes: input.notes ?? null,
        }),
      );
      return this.findOne(saved.id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Attendance record for employee #${input.employeeId} on ${input.workDate} already exists`,
        invalidReference: 'Referenced employee or schedule does not exist',
      });
    }
  }

  async adminUpdate(id: string, input: AdminUpdateAttendanceInput): Promise<AttendanceResponse> {
    const current = await this.attendanceRepo.findOne({
      where: { id },
      relations: { schedule: true },
    });
    if (!current) {
      throw new NotFoundException(`Attendance record #${id} not found`);
    }

    const scheduleId =
      input.scheduleId !== undefined ? input.scheduleId : current.scheduleId;
    const schedule = scheduleId
      ? await this.schedulesRepo.findOneBy({ id: scheduleId })
      : null;

    const clockInAt =
      input.clockInAt !== undefined
        ? input.clockInAt
          ? new Date(input.clockInAt)
          : null
        : current.clockInAt;
    const clockOutAt =
      input.clockOutAt !== undefined
        ? input.clockOutAt
          ? new Date(input.clockOutAt)
          : null
        : current.clockOutAt;

    if (clockInAt && clockOutAt && clockOutAt.getTime() < clockInAt.getTime()) {
      throw new BadRequestException('clockOutAt cannot be earlier than clockInAt');
    }

    const autoClockIn = clockInAt
      ? calculateClockInMetrics(current.workDate, clockInAt, this.timeZone, schedule)
      : { lateMinutes: 0, status: current.status };
    const autoWorked =
      clockInAt && clockOutAt ? calculateWorkedMinutes(clockInAt, clockOutAt, schedule) : 0;

    const result = await this.attendanceRepo.update(
      { id },
      {
        scheduleId,
        clockInAt,
        clockOutAt,
        status: input.status ?? autoClockIn.status,
        lateMinutes: input.lateMinutes ?? autoClockIn.lateMinutes,
        workedMinutes: input.workedMinutes ?? autoWorked,
        notes: input.notes !== undefined ? input.notes : current.notes,
      },
    );

    if (!result.affected) {
      throw new NotFoundException(`Attendance record #${id} not found`);
    }
    return this.findOne(id);
  }

  /**
   * Reconciles missing attendance rows for a given weekday:
   * marks active employees without a record as 'Holiday' (if public holiday) or 'Absent'.
   */
  async reconcileDate(workDate: string): Promise<{ workDate: string; inserted: number; statusApplied: AttendanceStatus | 'WeekendSkipped' }> {
    if (isWeekendDate(workDate)) {
      return { workDate, inserted: 0, statusApplied: 'WeekendSkipped' };
    }

    const holiday = await this.holidaysService.isHoliday(workDate);
    const statusToApply: AttendanceStatus = holiday ? 'Holiday' : 'Absent';

    const activeEmployees = await this.employeesRepo.find({
      where: { employmentStatus: 'Active' },
      select: { id: true, scheduleId: true, hireDate: true },
    });

    const eligible = activeEmployees.filter((e) => e.hireDate <= workDate);
    if (eligible.length === 0) {
      return { workDate, inserted: 0, statusApplied: statusToApply };
    }

    const existing = await this.attendanceRepo.find({
      where: { workDate },
      select: { employeeId: true },
    });
    const existingSet = new Set(existing.map((r) => r.employeeId));

    const missing = eligible.filter((e) => !existingSet.has(e.id));
    let inserted = 0;

    for (const emp of missing) {
      try {
        await this.attendanceRepo.save(
          this.attendanceRepo.create({
            employeeId: emp.id,
            scheduleId: emp.scheduleId,
            workDate,
            clockInAt: null,
            clockOutAt: null,
            status: statusToApply,
            lateMinutes: 0,
            workedMinutes: 0,
            notes: 'Auto-reconciled daily attendance',
          }),
        );
        inserted += 1;
      } catch {
        // Ignore concurrent insert on unique (employee_id, work_date)
      }
    }

    return { workDate, inserted, statusApplied: statusToApply };
  }

  @Cron('55 23 * * 1-5', { timeZone: 'Asia/Vientiane' })
  async handleDailyReconciliationCron(): Promise<void> {
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    const today = formatDateInTimeZone(new Date(), this.timeZone);
    try {
      const summary = await this.reconcileDate(today);
      this.logger.log('Completed daily attendance reconciliation', summary);
    } catch (error) {
      this.logger.error('Daily attendance reconciliation failed', error);
    }
  }
}
