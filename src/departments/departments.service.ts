import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import type { CreateDepartmentInput, UpdateDepartmentInput } from './departments.schemas.js';
import { DepartmentEntity } from './entities/department.entity.js';

@Injectable()
export class DepartmentsService {
  constructor(
    @InjectRepository(DepartmentEntity)
    private readonly repo: Repository<DepartmentEntity>,
  ) {}

  async findAll() {
    return this.repo.find({ order: { name: 'ASC' } });
  }

  async findOne(id: number) {
    const row = await this.repo.findOneBy({ id });
    if (!row) {
      throw new NotFoundException(`Department #${id} not found`);
    }
    return row;
  }

  async create(input: CreateDepartmentInput) {
    try {
      return await this.repo.save(
        this.repo.create({
          name: input.name,
          description: input.description ?? null,
        }),
      );
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Department '${input.name}' already exists`,
      });
    }
  }

  async update(id: number, input: UpdateDepartmentInput) {
    const changes: Partial<Pick<DepartmentEntity, 'name' | 'description'>> = {};
    if (input.name !== undefined) changes.name = input.name;
    if (input.description !== undefined) changes.description = input.description;

    if (Object.keys(changes).length === 0) {
      return this.findOne(id);
    }

    try {
      const result = await this.repo.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Department #${id} not found`);
      }
      return this.findOne(id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Department '${input.name ?? ''}' already exists`,
      });
    }
  }

  async remove(id: number): Promise<void> {
    try {
      const result = await this.repo.delete({ id });
      if (!result.affected) {
        throw new NotFoundException(`Department #${id} not found`);
      }
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        inUse: 'Cannot delete department while referenced by employees',
      });
    }
  }
}
