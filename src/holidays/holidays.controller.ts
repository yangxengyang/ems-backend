import { Can } from '@nestjs/authorization';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveIntParamSchema } from '../common/schemas/pagination.schema.js';
import {
  createHolidaySchema,
  type CreateHolidayInput,
  listHolidaysQuerySchema,
  type ListHolidaysQuery,
  updateHolidaySchema,
  type UpdateHolidayInput,
} from './holidays.schemas.js';
import { HolidaysService } from './holidays.service.js';

@ApiTags('Holidays')
@ApiBearerAuth()
@Controller('holidays')
export class HolidaysController {
  constructor(private readonly holidaysService: HolidaysService) {}

  @Get()
  @Can.Anyone()
  findAll(@Query({ schema: listHolidaysQuerySchema }) query: ListHolidaysQuery) {
    return this.holidaysService.findAll(query);
  }

  @Get(':id')
  @Can.Anyone()
  findOne(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.holidaysService.findOne(id);
  }

  @Post()
  @Can(AccessPolicy, 'manageHr')
  create(@Body({ schema: createHolidaySchema }) body: CreateHolidayInput) {
    return this.holidaysService.create(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageHr')
  update(
    @Param('id', { schema: positiveIntParamSchema }) id: number,
    @Body({ schema: updateHolidaySchema }) body: UpdateHolidayInput,
  ) {
    return this.holidaysService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(AccessPolicy, 'manageHr')
  remove(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.holidaysService.remove(id);
  }
}
