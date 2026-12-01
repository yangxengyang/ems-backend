import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import { PositionEntity } from './entities/position.entity.js';
import type { CreatePositionInput, UpdatePositionInput } from './positions.schemas.js';

@Injectable()
export class PositionsService {
  constructor(
    @InjectRepository(PositionEntity)
    private readonly repo: Repository<PositionEntity>,
  ) {}

  async findAll() {
    return this.repo.find({ order: { name: 'ASC' } });
  }

  async findOne(id: number) {
    const row = await this.repo.findOneBy({ id });
    if (!row) {
      throw new NotFoundException(`Position #${id} not found`);
    }
    return row;
  }

  async create(input: CreatePositionInput) {
    try {
      return await this.repo.save(
        this.repo.create({
          name: input.name,
          description: input.description ?? null,
        }),
      );
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Position '${input.name}' already exists`,
      });
    }
  }

  async update(id: number, input: UpdatePositionInput) {
    const changes: Partial<Pick<PositionEntity, 'name' | 'description'>> = {};
    if (input.name !== undefined) changes.name = input.name;
    if (input.description !== undefined) changes.description = input.description;

    if (Object.keys(changes).length === 0) {
      return this.findOne(id);
    }

    try {
      const result = await this.repo.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Position #${id} not found`);
      }
      return this.findOne(id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Position '${input.name ?? ''}' already exists`,
      });
    }
  }

  async remove(id: number): Promise<void> {
    try {
      const result = await this.repo.delete({ id });
      if (!result.affected) {
        throw new NotFoundException(`Position #${id} not found`);
      }
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        inUse: 'Cannot delete position while referenced by employees',
      });
    }
  }
}
