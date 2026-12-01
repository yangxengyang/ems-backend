import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveIntParamSchema } from '../common/schemas/pagination.schema.js';
import {
  createEmployeeSchema,
  type CreateEmployeeInput,
  listEmployeesQuerySchema,
  type ListEmployeesQuery,
  updateEmployeeSchema,
  type UpdateEmployeeInput,
  updateMyProfileSchema,
  type UpdateMyProfileInput,
} from './employees.schemas.js';
import { EmployeesService } from './employees.service.js';

@ApiTags('Employees')
@ApiBearerAuth()
@Controller('employees')
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Get('me')
  @Can.Anyone()
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.employeesService.findByUserIdOrThrow(user.id);
  }

  @Patch('me')
  @Can.Anyone()
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: updateMyProfileSchema }) body: UpdateMyProfileInput,
  ) {
    return this.employeesService.updateOwnProfile(user.id, body);
  }

  @Get()
  @Can(AccessPolicy, 'manageHr')
  list(@Query({ schema: listEmployeesQuerySchema }) query: ListEmployeesQuery) {
    return this.employeesService.list(query);
  }

  @Get(':id')
  @Can(AccessPolicy, 'manageHr')
  findOne(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.employeesService.findOne(id);
  }

  @Post()
  @Can(AccessPolicy, 'manageHr')
  create(@Body({ schema: createEmployeeSchema }) body: CreateEmployeeInput) {
    return this.employeesService.create(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageHr')
  update(
    @Param('id', { schema: positiveIntParamSchema }) id: number,
    @Body({ schema: updateEmployeeSchema }) body: UpdateEmployeeInput,
  ) {
    return this.employeesService.update(id, body);
  }
}
