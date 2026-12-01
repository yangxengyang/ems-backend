import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import { decimalToNumber, numberToDecimalString } from '../common/utils/decimal.util.js';
import { LeaveTypeEntity } from './entities/leave-type.entity.js';
import type {
  CreateLeaveTypeInput,
  ListLeaveTypesQuery,
  UpdateLeaveTypeInput,
} from './leave-types.schemas.js';

export interface LeaveTypeResponse {
  id: number;
  name: string;
  code: string;
  defaultDays: number;
  isPaid: boolean;
  requiresApproval: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class LeaveTypesService {
  constructor(
    @InjectRepository(LeaveTypeEntity)
    private readonly repo: Repository<LeaveTypeEntity>,
  ) {}

  private toResponse(row: LeaveTypeEntity): LeaveTypeResponse {
    return {
      id: row.id,
      name: row.name,
      code: row.code,
      defaultDays: decimalToNumber(row.defaultDays),
      isPaid: row.isPaid,
      requiresApproval: row.requiresApproval,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async findAll(query: ListLeaveTypesQuery): Promise<LeaveTypeResponse[]> {
    const where: Partial<Pick<LeaveTypeEntity, 'isActive'>> = {};
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }
    const rows = await this.repo.find({ where, order: { id: 'ASC' } });
    return rows.map((r) => this.toResponse(r));
  }

  async findOne(id: number): Promise<LeaveTypeResponse> {
    const row = await this.repo.findOneBy({ id });
    if (!row) {
      throw new NotFoundException(`Leave type #${id} not found`);
    }
    return this.toResponse(row);
  }

  async create(input: CreateLeaveTypeInput): Promise<LeaveTypeResponse> {
    try {
      const saved = await this.repo.save(
        this.repo.create({
          name: input.name,
          code: input.code,
          defaultDays: numberToDecimalString(input.defaultDays),
          isPaid: input.isPaid,
          requiresApproval: input.requiresApproval,
          isActive: input.isActive,
        }),
      );
      return this.toResponse(saved);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Leave type with name '${input.name}' or code '${input.code}' already exists`,
      });
    }
  }

  async update(id: number, input: UpdateLeaveTypeInput): Promise<LeaveTypeResponse> {
    const changes: Partial<LeaveTypeEntity> = {};
    if (input.name !== undefined) changes.name = input.name;
    if (input.code !== undefined) changes.code = input.code;
    if (input.defaultDays !== undefined) {
      changes.defaultDays = numberToDecimalString(input.defaultDays);
    }
    if (input.isPaid !== undefined) changes.isPaid = input.isPaid;
    if (input.requiresApproval !== undefined) changes.requiresApproval = input.requiresApproval;
    if (input.isActive !== undefined) changes.isActive = input.isActive;

    if (Object.keys(changes).length === 0) {
      return this.findOne(id);
    }

    try {
      const result = await this.repo.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Leave type #${id} not found`);
      }
      return this.findOne(id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: 'Leave type name or code already exists',
      });
    }
  }

  async remove(id: number): Promise<void> {
    try {
      const result = await this.repo.delete({ id });
      if (!result.affected) {
        throw new NotFoundException(`Leave type #${id} not found`);
      }
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        inUse: 'Cannot delete leave type while referenced by leave balances or requests',
      });
    }
  }
}
