import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import { RoleEntity } from './entities/role.entity.js';
import type { CreateRoleInput, UpdateRoleInput } from './roles.schemas.js';

export interface RoleResponse {
  id: number;
  name: string;
  description: string | null;
  createdAt: Date;
}

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(RoleEntity)
    private readonly rolesRepo: Repository<RoleEntity>,
  ) {}

  private toResponse(role: RoleEntity): RoleResponse {
    return {
      id: role.id,
      name: role.name,
      description: role.description,
      createdAt: role.createdAt,
    };
  }

  async findAll(): Promise<RoleResponse[]> {
    const rows = await this.rolesRepo.find({ order: { id: 'ASC' } });
    return rows.map((r) => this.toResponse(r));
  }

  async findOne(id: number): Promise<RoleResponse> {
    const role = await this.rolesRepo.findOneBy({ id });
    if (!role) {
      throw new NotFoundException(`Role #${id} not found`);
    }
    return this.toResponse(role);
  }

  async create(input: CreateRoleInput): Promise<RoleResponse> {
    try {
      const saved = await this.rolesRepo.save(
        this.rolesRepo.create({
          name: input.name,
          description: input.description ?? null,
        }),
      );
      return this.toResponse(saved);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Role '${input.name}' already exists`,
      });
    }
  }

  async update(id: number, input: UpdateRoleInput): Promise<RoleResponse> {
    const changes: Partial<Pick<RoleEntity, 'name' | 'description'>> = {};
    if (input.name !== undefined) changes.name = input.name;
    if (input.description !== undefined) changes.description = input.description;

    if (Object.keys(changes).length === 0) {
      return this.findOne(id);
    }

    try {
      const result = await this.rolesRepo.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Role #${id} not found`);
      }
      return this.findOne(id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Role '${input.name ?? ''}' already exists`,
      });
    }
  }

  async remove(id: number): Promise<void> {
    try {
      const result = await this.rolesRepo.delete({ id });
      if (!result.affected) {
        throw new NotFoundException(`Role #${id} not found`);
      }
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        inUse: 'Cannot delete a role that is still assigned to users',
      });
    }
  }
}
