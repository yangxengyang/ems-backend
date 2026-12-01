import { PasswordHasher } from '@nestjs/authentication';
import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { RoleEntity } from '../roles/entities/role.entity.js';
import { UserEntity } from './entities/user.entity.js';
import type {
  ChangeOwnPasswordInput,
  CreateUserInput,
  ListUsersQuery,
  UpdateUserInput,
} from './users.schemas.js';

export interface UserResponse {
  id: number;
  email: string;
  roleId: number;
  roleName: string | null;
  isActive: boolean;
  employeeId: number | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepo: Repository<UserEntity>,
    @InjectRepository(RoleEntity)
    private readonly rolesRepo: Repository<RoleEntity>,
    @InjectRepository(EmployeeEntity)
    private readonly employeesRepo: Repository<EmployeeEntity>,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  private toResponse(user: UserEntity, employeeId: number | null = null): UserResponse {
    return {
      id: user.id,
      email: user.email,
      roleId: user.roleId,
      roleName: user.role?.name ?? null,
      isActive: user.isActive,
      employeeId,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async findCredentialsByEmail(
    email: string,
  ): Promise<{ user: AuthenticatedUser; passwordHash: string } | null> {
    const normalized = email.trim().toLowerCase();
    const row = await this.usersRepo.findOne({
      where: { email: normalized },
      relations: { role: true },
    });
    if (!row || !row.role) {
      return null;
    }

    const employee = await this.employeesRepo.findOne({
      where: { userId: row.id },
      select: { id: true, employmentStatus: true },
    });

    if (employee && employee.employmentStatus === 'Resigned') {
      return null;
    }

    return {
      user: {
        id: row.id,
        email: row.email,
        roleId: row.roleId,
        roleName: row.role.name,
        isActive: row.isActive,
        employeeId: employee?.id ?? null,
      },
      passwordHash: row.password,
    };
  }

  async findAuthenticatedUserById(id: number): Promise<AuthenticatedUser | null> {
    const row = await this.usersRepo.findOne({
      where: { id, isActive: true },
      relations: { role: true },
    });
    if (!row || !row.role) {
      return null;
    }

    const employee = await this.employeesRepo.findOne({
      where: { userId: row.id },
      select: { id: true, employmentStatus: true },
    });

    if (employee && employee.employmentStatus === 'Resigned') {
      return null;
    }

    return {
      id: row.id,
      email: row.email,
      roleId: row.roleId,
      roleName: row.role.name,
      isActive: row.isActive,
      employeeId: employee?.id ?? null,
    };
  }

  async updatePasswordHash(id: number, passwordHash: string): Promise<void> {
    await this.usersRepo.update({ id }, { password: passwordHash });
  }

  async recordLogin(id: number): Promise<void> {
    await this.usersRepo.update({ id }, { lastLoginAt: new Date() });
  }

  async list(query: ListUsersQuery): Promise<{ items: UserResponse[]; nextCursor: number | null }> {
    const where: Record<string, unknown> = {};
    if (query.roleId !== undefined) where.roleId = query.roleId;
    if (query.isActive !== undefined) where.isActive = query.isActive;
    if (query.after !== undefined) where.id = MoreThan(query.after);

    const rows = await this.usersRepo.find({
      where,
      relations: { role: true },
      order: { id: 'ASC' },
      take: query.limit + 1,
    });

    const slice = rows.slice(0, query.limit);
    const userIds = slice.map((u) => u.id);
    const employeesByUserId = new Map<number, number>();
    if (userIds.length > 0) {
      const employees = await this.employeesRepo
        .createQueryBuilder('emp')
        .select(['emp.id', 'emp.userId'])
        .where('emp.user_id IN (:...userIds)', { userIds })
        .getMany();
      for (const emp of employees) {
        if (emp.userId !== null) {
          employeesByUserId.set(emp.userId, emp.id);
        }
      }
    }

    const items = slice.map((u) => this.toResponse(u, employeesByUserId.get(u.id) ?? null));
    const nextCursor = rows.length > query.limit ? items[items.length - 1].id : null;
    return { items, nextCursor };
  }

  async findOne(id: number): Promise<UserResponse> {
    const user = await this.usersRepo.findOne({
      where: { id },
      relations: { role: true },
    });
    if (!user) {
      throw new NotFoundException(`User #${id} not found`);
    }
    const employee = await this.employeesRepo.findOne({
      where: { userId: user.id },
      select: { id: true },
    });
    return this.toResponse(user, employee?.id ?? null);
  }

  async create(input: CreateUserInput): Promise<UserResponse> {
    const role = await this.rolesRepo.findOneBy({ id: input.roleId });
    if (!role) {
      throw new NotFoundException(`Role #${input.roleId} not found`);
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    try {
      const saved = await this.usersRepo.save(
        this.usersRepo.create({
          email: input.email.trim().toLowerCase(),
          password: passwordHash,
          roleId: input.roleId,
          isActive: input.isActive ?? true,
        }),
      );
      return this.findOne(saved.id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Email '${input.email}' is already registered`,
        invalidReference: `Role #${input.roleId} does not exist`,
      });
    }
  }

  async update(id: number, input: UpdateUserInput): Promise<UserResponse> {
    if (input.roleId !== undefined) {
      const role = await this.rolesRepo.findOneBy({ id: input.roleId });
      if (!role) {
        throw new NotFoundException(`Role #${input.roleId} not found`);
      }
    }

    const changes: Partial<Pick<UserEntity, 'email' | 'password' | 'roleId' | 'isActive'>> = {};
    if (input.email !== undefined) changes.email = input.email.trim().toLowerCase();
    if (input.roleId !== undefined) changes.roleId = input.roleId;
    if (input.isActive !== undefined) changes.isActive = input.isActive;
    if (input.password !== undefined) {
      changes.password = await this.passwordHasher.hash(input.password);
    }

    if (Object.keys(changes).length === 0) {
      return this.findOne(id);
    }

    try {
      const result = await this.usersRepo.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`User #${id} not found`);
      }
      return this.findOne(id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Email '${input.email ?? ''}' is already registered`,
      });
    }
  }

  async changeOwnPassword(userId: number, input: ChangeOwnPasswordInput): Promise<void> {
    const user = await this.usersRepo.findOneBy({ id: userId });
    const valid = await this.passwordHasher.verify(input.currentPassword, user?.password);
    if (!valid || !user) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const newHash = await this.passwordHasher.hash(input.newPassword);
    await this.usersRepo.update({ id: userId }, { password: newHash });
  }
}
