import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import { getZonedParts } from '../common/utils/date.util.js';
import {
  fromTenthsToNumber,
  numberToDecimalString,
  toTenths,
} from '../common/utils/decimal.util.js';
import type { AppEnv } from '../config/env.schema.js';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { LeaveTypeEntity } from '../leave-types/entities/leave-type.entity.js';
import { LeaveBalanceEntity } from './entities/leave-balance.entity.js';
import type {
  InitializeYearBalancesInput,
  ListLeaveBalancesQuery,
  MyLeaveBalancesQuery,
  UpdateLeaveBalanceInput,
  UpsertLeaveBalanceInput,
} from './leave-balances.schemas.js';

export interface LeaveBalanceResponse {
  id: number;
  employeeId: number;
  employeeCode: string | null;
  employeeName: string | null;
  leaveTypeId: number;
  leaveTypeCode: string | null;
  leaveTypeName: string | null;
  leaveYear: number;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  availableDays: number;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class LeaveBalancesService {
  private readonly timeZone: string;

  constructor(
    @InjectRepository(LeaveBalanceEntity)
    private readonly balancesRepo: Repository<LeaveBalanceEntity>,
    @InjectRepository(EmployeeEntity)
    private readonly employeesRepo: Repository<EmployeeEntity>,
    @InjectRepository(LeaveTypeEntity)
    private readonly leaveTypesRepo: Repository<LeaveTypeEntity>,
    config: ConfigService<AppEnv, true>,
  ) {
    this.timeZone = config.get('APP_TIMEZONE', { infer: true });
  }

  private toResponse(row: LeaveBalanceEntity): LeaveBalanceResponse {
    const allocatedTenths = toTenths(row.allocatedDays);
    const usedTenths = toTenths(row.usedDays);
    const pendingTenths = toTenths(row.pendingDays);
    const availableTenths = Math.max(0, allocatedTenths - usedTenths - pendingTenths);

    return {
      id: row.id,
      employeeId: row.employeeId,
      employeeCode: row.employee?.employeeCode ?? null,
      employeeName: row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : null,
      leaveTypeId: row.leaveTypeId,
      leaveTypeCode: row.leaveType?.code ?? null,
      leaveTypeName: row.leaveType?.name ?? null,
      leaveYear: row.leaveYear,
      allocatedDays: fromTenthsToNumber(allocatedTenths),
      usedDays: fromTenthsToNumber(usedTenths),
      pendingDays: fromTenthsToNumber(pendingTenths),
      availableDays: fromTenthsToNumber(availableTenths),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async findOne(id: number): Promise<LeaveBalanceResponse> {
    const row = await this.balancesRepo.findOne({
      where: { id },
      relations: { employee: true, leaveType: true },
    });
    if (!row) {
      throw new NotFoundException(`Leave balance #${id} not found`);
    }
    return this.toResponse(row);
  }

  async list(query: ListLeaveBalancesQuery): Promise<LeaveBalanceResponse[]> {
    const where: Partial<Pick<LeaveBalanceEntity, 'employeeId' | 'leaveTypeId' | 'leaveYear'>> = {};
    if (query.employeeId !== undefined) where.employeeId = query.employeeId;
    if (query.leaveTypeId !== undefined) where.leaveTypeId = query.leaveTypeId;
    if (query.leaveYear !== undefined) where.leaveYear = query.leaveYear;

    const rows = await this.balancesRepo.find({
      where,
      relations: { employee: true, leaveType: true },
      order: { leaveYear: 'DESC', employeeId: 'ASC', leaveTypeId: 'ASC' },
    });
    return rows.map((r) => this.toResponse(r));
  }

  async listMine(
    employeeId: number | null,
    query: MyLeaveBalancesQuery,
  ): Promise<LeaveBalanceResponse[]> {
    if (!employeeId) {
      throw new ForbiddenException('Your user account is not linked to an employee profile');
    }
    const leaveYear = query.leaveYear ?? getZonedParts(new Date(), this.timeZone).year;
    return this.list({ employeeId, leaveYear });
  }

  async upsert(input: UpsertLeaveBalanceInput): Promise<LeaveBalanceResponse> {
    const existing = await this.balancesRepo.findOneBy({
      employeeId: input.employeeId,
      leaveTypeId: input.leaveTypeId,
      leaveYear: input.leaveYear,
    });

    const allocatedStr = numberToDecimalString(input.allocatedDays);

    if (existing) {
      await this.balancesRepo.update({ id: existing.id }, { allocatedDays: allocatedStr });
      return this.findOne(existing.id);
    }

    try {
      const saved = await this.balancesRepo.save(
        this.balancesRepo.create({
          employeeId: input.employeeId,
          leaveTypeId: input.leaveTypeId,
          leaveYear: input.leaveYear,
          allocatedDays: allocatedStr,
          usedDays: '0.0',
          pendingDays: '0.0',
        }),
      );
      return this.findOne(saved.id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: 'Leave balance for this employee, leave type, and year already exists',
        invalidReference: 'Referenced employee or leave type does not exist',
      });
    }
  }

  async update(id: number, input: UpdateLeaveBalanceInput): Promise<LeaveBalanceResponse> {
    const result = await this.balancesRepo.update(
      { id },
      { allocatedDays: numberToDecimalString(input.allocatedDays) },
    );
    if (!result.affected) {
      throw new NotFoundException(`Leave balance #${id} not found`);
    }
    return this.findOne(id);
  }

  async initializeYear(
    input: InitializeYearBalancesInput,
  ): Promise<{ leaveYear: number; created: number }> {
    const [activeEmployees, activeLeaveTypes, existingBalances] = await Promise.all([
      this.employeesRepo.find({
        where: { employmentStatus: 'Active' },
        select: { id: true },
      }),
      this.leaveTypesRepo.find({
        where: { isActive: true },
        select: { id: true, defaultDays: true },
      }),
      this.balancesRepo.find({
        where: { leaveYear: input.leaveYear },
        select: { employeeId: true, leaveTypeId: true },
      }),
    ]);

    const existingKeys = new Set(
      existingBalances.map((b) => `${b.employeeId}:${b.leaveTypeId}`),
    );

    let created = 0;
    for (const emp of activeEmployees) {
      for (const lt of activeLeaveTypes) {
        if (existingKeys.has(`${emp.id}:${lt.id}`)) {
          continue;
        }
        try {
          await this.balancesRepo.save(
            this.balancesRepo.create({
              employeeId: emp.id,
              leaveTypeId: lt.id,
              leaveYear: input.leaveYear,
              allocatedDays: lt.defaultDays,
              usedDays: '0.0',
              pendingDays: '0.0',
            }),
          );
          created += 1;
        } catch {
          // Ignore duplicate race
        }
      }
    }

    return { leaveYear: input.leaveYear, created };
  }
}
