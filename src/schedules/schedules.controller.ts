import { Can } from '@nestjs/authorization';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveIntParamSchema } from '../common/schemas/pagination.schema.js';
import {
  createScheduleSchema,
  type CreateScheduleInput,
  listSchedulesQuerySchema,
  type ListSchedulesQuery,
  updateScheduleSchema,
  type UpdateScheduleInput,
} from './schedules.schemas.js';
import { SchedulesService } from './schedules.service.js';

@ApiTags('Work Schedules')
@ApiBearerAuth()
@Controller('schedules')
export class SchedulesController {
  constructor(private readonly schedulesService: SchedulesService) {}

  @Get()
  @Can.Anyone()
  findAll(@Query({ schema: listSchedulesQuerySchema }) query: ListSchedulesQuery) {
    return this.schedulesService.findAll(query);
  }

  @Get(':id')
  @Can.Anyone()
  findOne(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.schedulesService.findOne(id);
  }

  @Post()
  @Can(AccessPolicy, 'manageHr')
  create(@Body({ schema: createScheduleSchema }) body: CreateScheduleInput) {
    return this.schedulesService.create(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageHr')
  update(
    @Param('id', { schema: positiveIntParamSchema }) id: number,
    @Body({ schema: updateScheduleSchema }) body: UpdateScheduleInput,
  ) {
    return this.schedulesService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(AccessPolicy, 'manageHr')
  remove(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.schedulesService.remove(id);
  }
}
