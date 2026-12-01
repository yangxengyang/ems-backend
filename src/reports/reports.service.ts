import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AttendanceEntity } from '../attendance/entities/attendance.entity.js';
import { formatDateInTimeZone } from '../common/utils/date.util.js';
import { fromTenthsToNumber, toTenths } from '../common/utils/decimal.util.js';
import type { AppEnv } from '../config/env.schema.js';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { LeaveBalanceEntity } from '../leave-balances/entities/leave-balance.entity.js';
import { LeaveRequestEntity } from '../leaves/entities/leave-request.entity.js';
import type { AttendanceSummaryQuery, LeaveSummaryQuery } from './reports.schemas.js';

@Injectable()
export class ReportsService {
  private readonly timeZone: string;

  constructor(
    @InjectRepository(EmployeeEntity)
    private readonly employeesRepo: Repository<EmployeeEntity>,
    @InjectRepository(AttendanceEntity)
    private readonly attendanceRepo: Repository<AttendanceEntity>,
    @InjectRepository(LeaveBalanceEntity)
    private readonly balancesRepo: Repository<LeaveBalanceEntity>,
    @InjectRepository(LeaveRequestEntity)
    private readonly leaveRequestsRepo: Repository<LeaveRequestEntity>,
    config: ConfigService<AppEnv, true>,
  ) {
    this.timeZone = config.get('APP_TIMEZONE', { infer: true });
  }

  async getOverview() {
    const todayStr = formatDateInTimeZone(new Date(), this.timeZone);

    const [employeeCountsRaw, todayAttendanceRaw, pendingLeavesCount] = await Promise.all([
      this.employeesRepo
        .createQueryBuilder('emp')
        .select('emp.employment_status', 'status')
        .addSelect('COUNT(emp.id)', 'count')
        .groupBy('emp.employment_status')
        .getRawMany<{ status: string; count: string }>(),
      this.attendanceRepo
        .createQueryBuilder('att')
        .select('att.status', 'status')
        .addSelect('COUNT(att.id)', 'count')
        .where('att.work_date = :todayStr', { todayStr })
        .groupBy('att.status')
        .getRawMany<{ status: string; count: string }>(),
      this.leaveRequestsRepo.count({ where: { status: 'Pending' } }),
    ]);

    const employeesByStatus: Record<string, number> = {
      Active: 0,
      Inactive: 0,
      Resigned: 0,
    };
    for (const r of employeeCountsRaw) {
      employeesByStatus[r.status] = Number(r.count);
    }

    const todayAttendanceByStatus: Record<string, number> = {
      Present: 0,
      Late: 0,
      HalfDay: 0,
      Absent: 0,
      OnLeave: 0,
      Holiday: 0,
    };
    for (const r of todayAttendanceRaw) {
      todayAttendanceByStatus[r.status] = Number(r.count);
    }

    return {
      date: todayStr,
      employeesByStatus,
      todayAttendanceByStatus,
      pendingLeaveRequests: pendingLeavesCount,
    };
  }

  async getAttendanceSummary(query: AttendanceSummaryQuery) {
    if (query.endDate < query.startDate) {
      throw new BadRequestException('endDate cannot be earlier than startDate');
    }

    const qb = this.employeesRepo
      .createQueryBuilder('emp')
      .leftJoin('emp.department', 'dept')
      .leftJoin(
        AttendanceEntity,
        'att',
        'att.employee_id = emp.id AND att.work_date BETWEEN :startDate AND :endDate',
        { startDate: query.startDate, endDate: query.endDate },
      )
      .select('emp.id', 'employeeId')
      .addSelect('emp.employee_code', 'employeeCode')
      .addSelect('emp.first_name', 'firstName')
      .addSelect('emp.last_name', 'lastName')
      .addSelect('dept.name', 'departmentName')
      .addSelect(`SUM(CASE WHEN att.status = 'Present' THEN 1 ELSE 0 END)`, 'presentDays')
      .addSelect(`SUM(CASE WHEN att.status = 'Late' THEN 1 ELSE 0 END)`, 'lateDays')
      .addSelect(`SUM(CASE WHEN att.status = 'HalfDay' THEN 1 ELSE 0 END)`, 'halfDays')
      .addSelect(`SUM(CASE WHEN att.status = 'Absent' THEN 1 ELSE 0 END)`, 'absentDays')
      .addSelect(`SUM(CASE WHEN att.status = 'OnLeave' THEN 1 ELSE 0 END)`, 'onLeaveDays')
      .addSelect(`SUM(CASE WHEN att.status = 'Holiday' THEN 1 ELSE 0 END)`, 'holidayDays')
      .addSelect('COALESCE(SUM(att.late_minutes), 0)', 'totalLateMinutes')
      .addSelect('COALESCE(SUM(att.worked_minutes), 0)', 'totalWorkedMinutes')
      .groupBy('emp.id')
      .addGroupBy('emp.employee_code')
      .addGroupBy('emp.first_name')
      .addGroupBy('emp.last_name')
      .addGroupBy('dept.name')
      .orderBy('emp.employee_code', 'ASC');

    if (query.departmentId !== undefined) {
      qb.where('emp.department_id = :departmentId', { departmentId: query.departmentId });
    }

    const raw = await qb.getRawMany<{
      employeeId: number | string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      departmentName: string | null;
      presentDays: string | null;
      lateDays: string | null;
      halfDays: string | null;
      absentDays: string | null;
      onLeaveDays: string | null;
      holidayDays: string | null;
      totalLateMinutes: string | null;
      totalWorkedMinutes: string | null;
    }>();

    return {
      startDate: query.startDate,
      endDate: query.endDate,
      items: raw.map((r) => ({
        employeeId: Number(r.employeeId),
        employeeCode: r.employeeCode,
        employeeName: `${r.firstName} ${r.lastName}`,
        departmentName: r.departmentName ?? null,
        presentDays: Number(r.presentDays ?? 0),
        lateDays: Number(r.lateDays ?? 0),
        halfDays: Number(r.halfDays ?? 0),
        absentDays: Number(r.absentDays ?? 0),
        onLeaveDays: Number(r.onLeaveDays ?? 0),
        holidayDays: Number(r.holidayDays ?? 0),
        totalLateMinutes: Number(r.totalLateMinutes ?? 0),
        totalWorkedMinutes: Number(r.totalWorkedMinutes ?? 0),
      })),
    };
  }

  async getLeaveSummary(query: LeaveSummaryQuery) {
    const qb = this.balancesRepo
      .createQueryBuilder('lb')
      .innerJoinAndSelect('lb.employee', 'emp')
      .leftJoinAndSelect('emp.department', 'dept')
      .innerJoinAndSelect('lb.leaveType', 'lt')
      .where('lb.leave_year = :leaveYear', { leaveYear: query.leaveYear })
      .orderBy('emp.employee_code', 'ASC')
      .addOrderBy('lt.code', 'ASC');

    if (query.departmentId !== undefined) {
      qb.andWhere('emp.department_id = :departmentId', { departmentId: query.departmentId });
    }

    const balances = await qb.getMany();

    return {
      leaveYear: query.leaveYear,
      items: balances.map((b) => {
        const allocated = toTenths(b.allocatedDays);
        const used = toTenths(b.usedDays);
        const pending = toTenths(b.pendingDays);
        return {
          employeeId: b.employeeId,
          employeeCode: b.employee?.employeeCode ?? null,
          employeeName: b.employee ? `${b.employee.firstName} ${b.employee.lastName}` : null,
          departmentName: b.employee?.department?.name ?? null,
          leaveTypeCode: b.leaveType?.code ?? null,
          leaveTypeName: b.leaveType?.name ?? null,
          allocatedDays: fromTenthsToNumber(allocated),
          usedDays: fromTenthsToNumber(used),
          pendingDays: fromTenthsToNumber(pending),
          availableDays: fromTenthsToNumber(Math.max(0, allocated - used - pending)),
        };
      }),
    };
  }
}
