import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { rethrowMysqlConstraintError } from '../common/errors/mysql-error.util.js';
import { isHolidayDate } from '../common/utils/date.util.js';
import { HolidayEntity } from './entities/holiday.entity.js';
import type {
  CreateHolidayInput,
  ListHolidaysQuery,
  UpdateHolidayInput,
} from './holidays.schemas.js';

@Injectable()
export class HolidaysService {
  constructor(
    @InjectRepository(HolidayEntity)
    private readonly repo: Repository<HolidayEntity>,
  ) {}

  async findAll(query: ListHolidaysQuery) {
    if (query.year === undefined) {
      return this.repo.find({ order: { holidayDate: 'ASC' } });
    }

    const start = `${query.year}-01-01`;
    const end = `${query.year}-12-31`;
    return this.repo
      .createQueryBuilder('h')
      .where('(h.holiday_date BETWEEN :start AND :end) OR h.is_recurring = :rec', {
        start,
        end,
        rec: true,
      })
      .orderBy('h.holiday_date', 'ASC')
      .getMany();
  }

  async findForDateRange(startDate: string, endDate: string): Promise<HolidayEntity[]> {
    return this.repo
      .createQueryBuilder('h')
      .where('(h.holiday_date BETWEEN :startDate AND :endDate) OR h.is_recurring = :rec', {
        startDate,
        endDate,
        rec: true,
      })
      .getMany();
  }

  async isHoliday(dateStr: string): Promise<boolean> {
    const candidates = await this.findForDateRange(dateStr, dateStr);
    return isHolidayDate(dateStr, candidates);
  }

  async findOne(id: number) {
    const row = await this.repo.findOneBy({ id });
    if (!row) {
      throw new NotFoundException(`Holiday #${id} not found`);
    }
    return row;
  }

  async create(input: CreateHolidayInput) {
    try {
      return await this.repo.save(
        this.repo.create({
          holidayDate: input.holidayDate,
          name: input.name,
          isRecurring: input.isRecurring,
        }),
      );
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `A holiday on '${input.holidayDate}' already exists`,
      });
    }
  }

  async update(id: number, input: UpdateHolidayInput) {
    const changes: Partial<Pick<HolidayEntity, 'holidayDate' | 'name' | 'isRecurring'>> = {};
    if (input.holidayDate !== undefined) changes.holidayDate = input.holidayDate;
    if (input.name !== undefined) changes.name = input.name;
    if (input.isRecurring !== undefined) changes.isRecurring = input.isRecurring;

    if (Object.keys(changes).length === 0) {
      return this.findOne(id);
    }

    try {
      const result = await this.repo.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Holiday #${id} not found`);
      }
      return this.findOne(id);
    } catch (error) {
      rethrowMysqlConstraintError(error, {
        duplicate: `A holiday on '${input.holidayDate ?? ''}' already exists`,
      });
    }
  }

  async remove(id: number): Promise<void> {
    const result = await this.repo.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Holiday #${id} not found`);
    }
  }
}
