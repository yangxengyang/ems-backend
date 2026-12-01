import { Can } from '@nestjs/authorization';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveIntParamSchema } from '../common/schemas/pagination.schema.js';
import {
  createLeaveTypeSchema,
  type CreateLeaveTypeInput,
  listLeaveTypesQuerySchema,
  type ListLeaveTypesQuery,
  updateLeaveTypeSchema,
  type UpdateLeaveTypeInput,
} from './leave-types.schemas.js';
import { LeaveTypesService } from './leave-types.service.js';

@ApiTags('Leave Types')
@ApiBearerAuth()
@Controller('leave-types')
export class LeaveTypesController {
  constructor(private readonly leaveTypesService: LeaveTypesService) {}

  @Get()
  @Can.Anyone()
  findAll(@Query({ schema: listLeaveTypesQuerySchema }) query: ListLeaveTypesQuery) {
    return this.leaveTypesService.findAll(query);
  }

  @Get(':id')
  @Can.Anyone()
  findOne(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.leaveTypesService.findOne(id);
  }

  @Post()
  @Can(AccessPolicy, 'manageHr')
  create(@Body({ schema: createLeaveTypeSchema }) body: CreateLeaveTypeInput) {
    return this.leaveTypesService.create(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageHr')
  update(
    @Param('id', { schema: positiveIntParamSchema }) id: number,
    @Body({ schema: updateLeaveTypeSchema }) body: UpdateLeaveTypeInput,
  ) {
    return this.leaveTypesService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(AccessPolicy, 'manageHr')
  remove(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.leaveTypesService.remove(id);
  }
}
