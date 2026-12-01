import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import { parseTimeToMinutes } from '../common/utils/date.util.js';
import { WorkScheduleEntity } from './entities/work-schedule.entity.js';
import type {
  CreateScheduleInput,
  ListSchedulesQuery,
  UpdateScheduleInput,
} from './schedules.schemas.js';

function normalizeTime(value: string): string {
  return value.length === 5 ? `${value}:00` : value;
}

@Injectable()
export class SchedulesService {
  constructor(
    @InjectRepository(WorkScheduleEntity)
    private readonly repo: Repository<WorkScheduleEntity>,
  ) {}

  private validateShiftWindow(startTime: string, endTime: string, crossesMidnight: boolean) {
    const startMins = parseTimeToMinutes(startTime);
    const endMins = parseTimeToMinutes(endTime);
    if (!crossesMidnight && endMins <= startMins) {
      throw new BadRequestException(
        'endTime must be after startTime when crossesMidnight is false',
      );
    }
    if (crossesMidnight && endMins >= startMins) {
      throw new BadRequestException(
        'endTime must be earlier on the clock than startTime when crossesMidnight is true',
      );
    }
  }

  async findAll(query: ListSchedulesQuery) {
    const where: Partial<Pick<WorkScheduleEntity, 'isActive'>> = {};
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }
    return this.repo.find({ where, order: { id: 'ASC' } });
  }

  async findOne(id: number) {
    const row = await this.repo.findOneBy({ id });
    if (!row) {
      throw new NotFoundException(`Work schedule #${id} not found`);
    }
    return row;
  }

  async create(input: CreateScheduleInput) {
    const startTime = normalizeTime(input.startTime);
    const endTime = normalizeTime(input.endTime);
    this.validateShiftWindow(startTime, endTime, input.crossesMidnight);

    try {
      return await this.repo.save(
        this.repo.create({
          name: input.name,
          startTime,
          endTime,
          crossesMidnight: input.crossesMidnight,
          graceMinutes: input.graceMinutes,
          breakMinutes: input.breakMinutes,
          isActive: input.isActive,
        }),
      );
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Work schedule '${input.name}' already exists`,
      });
    }
  }

  async update(id: number, input: UpdateScheduleInput) {
    const current = await this.findOne(id);
    const startTime = input.startTime !== undefined ? normalizeTime(input.startTime) : current.startTime;
    const endTime = input.endTime !== undefined ? normalizeTime(input.endTime) : current.endTime;
    const crossesMidnight =
      input.crossesMidnight !== undefined ? input.crossesMidnight : current.crossesMidnight;

    this.validateShiftWindow(startTime, endTime, crossesMidnight);

    const changes: Partial<WorkScheduleEntity> = {};
    if (input.name !== undefined) changes.name = input.name;
    if (input.startTime !== undefined) changes.startTime = startTime;
    if (input.endTime !== undefined) changes.endTime = endTime;
    if (input.crossesMidnight !== undefined) changes.crossesMidnight = input.crossesMidnight;
    if (input.graceMinutes !== undefined) changes.graceMinutes = input.graceMinutes;
    if (input.breakMinutes !== undefined) changes.breakMinutes = input.breakMinutes;
    if (input.isActive !== undefined) changes.isActive = input.isActive;

    if (Object.keys(changes).length === 0) {
      return current;
    }

    try {
      const result = await this.repo.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Work schedule #${id} not found`);
      }
      return this.findOne(id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `Work schedule '${input.name ?? ''}' already exists`,
      });
    }
  }

  async remove(id: number): Promise<void> {
    try {
      const result = await this.repo.delete({ id });
      if (!result.affected) {
        throw new NotFoundException(`Work schedule #${id} not found`);
      }
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        inUse: 'Cannot delete work schedule while referenced by employees or attendance',
      });
    }
  }
}
