import { PasswordHasher } from '@nestjs/authentication';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import { getZonedParts } from '../common/utils/date.util.js';
import type { AppEnv } from '../config/env.schema.js';
import { LeaveBalanceEntity } from '../leave-balances/entities/leave-balance.entity.js';
import { LeaveTypeEntity } from '../leave-types/entities/leave-type.entity.js';
import { UserEntity } from '../users/entities/user.entity.js';
import type {
  CreateEmployeeInput,
  ListEmployeesQuery,
  UpdateEmployeeInput,
  UpdateMyProfileInput,
} from './employees.schemas.js';
import { EmployeeEntity } from './entities/employee.entity.js';

export interface EmployeeResponse {
  id: number;
  userId: number | null;
  departmentId: number | null;
  departmentName: string | null;
  positionId: number | null;
  positionName: string | null;
  scheduleId: number | null;
  scheduleName: string | null;
  employeeCode: string;
  firstName: string;
  lastName: string;
  gender: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  hireDate: string;
  employmentStatus: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class EmployeesService {
  private readonly timeZone: string;

  constructor(
    @InjectRepository(EmployeeEntity)
    private readonly employeesRepo: Repository<EmployeeEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly passwordHasher: PasswordHasher,
    config: ConfigService<AppEnv, true>,
  ) {
    this.timeZone = config.get('APP_TIMEZONE', { infer: true });
  }

  private toResponse(emp: EmployeeEntity): EmployeeResponse {
    return {
      id: emp.id,
      userId: emp.userId,
      departmentId: emp.departmentId,
      departmentName: emp.department?.name ?? null,
      positionId: emp.positionId,
      positionName: emp.position?.name ?? null,
      scheduleId: emp.scheduleId,
      scheduleName: emp.schedule?.name ?? null,
      employeeCode: emp.employeeCode,
      firstName: emp.firstName,
      lastName: emp.lastName,
      gender: emp.gender,
      phone: emp.phone,
      email: emp.email,
      address: emp.address,
      hireDate: emp.hireDate,
      employmentStatus: emp.employmentStatus,
      createdAt: emp.createdAt,
      updatedAt: emp.updatedAt,
    };
  }

  async list(
    query: ListEmployeesQuery,
  ): Promise<{ items: EmployeeResponse[]; nextCursor: number | null }> {
    const qb = this.employeesRepo
      .createQueryBuilder('emp')
      .leftJoinAndSelect('emp.department', 'department')
      .leftJoinAndSelect('emp.position', 'position')
      .leftJoinAndSelect('emp.schedule', 'schedule');

    if (query.after !== undefined) {
      qb.andWhere('emp.id > :after', { after: query.after });
    }
    if (query.departmentId !== undefined) {
      qb.andWhere('emp.department_id = :departmentId', { departmentId: query.departmentId });
    }
    if (query.positionId !== undefined) {
      qb.andWhere('emp.position_id = :positionId', { positionId: query.positionId });
    }
    if (query.scheduleId !== undefined) {
      qb.andWhere('emp.schedule_id = :scheduleId', { scheduleId: query.scheduleId });
    }
    if (query.employmentStatus !== undefined) {
      qb.andWhere('emp.employment_status = :employmentStatus', {
        employmentStatus: query.employmentStatus,
      });
    }
    if (query.search) {
      const term = `%${query.search}%`;
      qb.andWhere(
        '(emp.employee_code LIKE :term OR emp.first_name LIKE :term OR emp.last_name LIKE :term OR emp.email LIKE :term)',
        { term },
      );
    }

    const rows = await qb
      .orderBy('emp.id', 'ASC')
      .take(query.limit + 1)
      .getMany();

    const slice = rows.slice(0, query.limit);
    const items = slice.map((r) => this.toResponse(r));
    const nextCursor = rows.length > query.limit ? items[items.length - 1].id : null;
    return { items, nextCursor };
  }

  async findOne(id: number): Promise<EmployeeResponse> {
    const row = await this.employeesRepo.findOne({
      where: { id },
      relations: { department: true, position: true, schedule: true },
    });
    if (!row) {
      throw new NotFoundException(`Employee #${id} not found`);
    }
    return this.toResponse(row);
  }

  async findByUserIdOrThrow(userId: number): Promise<EmployeeResponse> {
    const row = await this.employeesRepo.findOne({
      where: { userId },
      relations: { department: true, position: true, schedule: true },
    });
    if (!row) {
      throw new NotFoundException('No employee profile is linked to your user account');
    }
    return this.toResponse(row);
  }

  async create(input: CreateEmployeeInput): Promise<EmployeeResponse> {
    if (input.userId && input.userAccount) {
      throw new BadRequestException('Provide either userId or userAccount, not both');
    }

    const passwordHash = input.userAccount
      ? await this.passwordHasher.hash(input.userAccount.password)
      : null;

    let createdEmployeeId = 0;

    try {
      await this.dataSource.transaction(async (manager) => {
        let linkedUserId = input.userId ?? null;

        if (input.userAccount && passwordHash) {
          const userRepo = manager.getRepository(UserEntity);
          const createdUser = await userRepo.save(
            userRepo.create({
              email: input.userAccount.email.trim().toLowerCase(),
              password: passwordHash,
              roleId: input.userAccount.roleId,
              isActive: input.employmentStatus !== 'Resigned',
            }),
          );
          linkedUserId = createdUser.id;
        }

        const empRepo = manager.getRepository(EmployeeEntity);
        const savedEmp = await empRepo.save(
          empRepo.create({
            userId: linkedUserId,
            departmentId: input.departmentId ?? null,
            positionId: input.positionId ?? null,
            scheduleId: input.scheduleId ?? null,
            employeeCode: input.employeeCode,
            firstName: input.firstName,
            lastName: input.lastName,
            gender: input.gender ?? null,
            phone: input.phone ?? null,
            email: input.email ?? input.userAccount?.email ?? null,
            address: input.address ?? null,
            hireDate: input.hireDate,
            employmentStatus: input.employmentStatus,
          }),
        );

        createdEmployeeId = savedEmp.id;

        if (input.initializeLeaveBalances) {
          const currentYear = getZonedParts(new Date(), this.timeZone).year;
          const leaveTypes = await manager
            .getRepository(LeaveTypeEntity)
            .find({ where: { isActive: true } });

          if (leaveTypes.length > 0) {
            const balanceRepo = manager.getRepository(LeaveBalanceEntity);
            const balances = leaveTypes.map((lt) =>
              balanceRepo.create({
                employeeId: savedEmp.id,
                leaveTypeId: lt.id,
                leaveYear: currentYear,
                allocatedDays: lt.defaultDays,
                usedDays: '0.0',
                pendingDays: '0.0',
              }),
            );
            await balanceRepo.save(balances);
          }
        }
      });
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: 'Employee code, email, or linked user account already exists',
        invalidReference: 'Referenced department, position, schedule, user, or role does not exist',
      });
    }

    return this.findOne(createdEmployeeId);
  }

  async update(id: number, input: UpdateEmployeeInput): Promise<EmployeeResponse> {
    const changes: Partial<EmployeeEntity> = {};
    if (input.employeeCode !== undefined) changes.employeeCode = input.employeeCode;
    if (input.firstName !== undefined) changes.firstName = input.firstName;
    if (input.lastName !== undefined) changes.lastName = input.lastName;
    if (input.gender !== undefined) changes.gender = input.gender;
    if (input.phone !== undefined) changes.phone = input.phone;
    if (input.email !== undefined) changes.email = input.email;
    if (input.address !== undefined) changes.address = input.address;
    if (input.hireDate !== undefined) changes.hireDate = input.hireDate;
    if (input.employmentStatus !== undefined) changes.employmentStatus = input.employmentStatus;
    if (input.userId !== undefined) changes.userId = input.userId;
    if (input.departmentId !== undefined) changes.departmentId = input.departmentId;
    if (input.positionId !== undefined) changes.positionId = input.positionId;
    if (input.scheduleId !== undefined) changes.scheduleId = input.scheduleId;

    if (Object.keys(changes).length === 0) {
      return this.findOne(id);
    }

    try {
      await this.dataSource.transaction(async (manager) => {
        const empRepo = manager.getRepository(EmployeeEntity);
        const result = await empRepo.update({ id }, changes);
        if (!result.affected) {
          throw new NotFoundException(`Employee #${id} not found`);
        }

        if (input.employmentStatus === 'Resigned') {
          const updated = await empRepo.findOneBy({ id });
          if (updated?.userId) {
            await manager
              .getRepository(UserEntity)
              .update({ id: updated.userId }, { isActive: false });
          }
        }
      });
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: 'Employee code, email, or linked user account already exists',
        invalidReference: 'Referenced department, position, schedule, or user does not exist',
      });
    }

    return this.findOne(id);
  }

  async updateOwnProfile(userId: number, input: UpdateMyProfileInput): Promise<EmployeeResponse> {
    const current = await this.findByUserIdOrThrow(userId);
    const changes: Partial<Pick<EmployeeEntity, 'phone' | 'address'>> = {};
    if (input.phone !== undefined) changes.phone = input.phone;
    if (input.address !== undefined) changes.address = input.address;

    if (Object.keys(changes).length > 0) {
      await this.employeesRepo.update({ id: current.id }, changes);
    }
    return this.findOne(current.id);
  }
}
