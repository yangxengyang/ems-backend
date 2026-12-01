import { Can } from '@nestjs/authorization';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveIntParamSchema } from '../common/schemas/pagination.schema.js';
import {
  createDepartmentSchema,
  type CreateDepartmentInput,
  updateDepartmentSchema,
  type UpdateDepartmentInput,
} from './departments.schemas.js';
import { DepartmentsService } from './departments.service.js';

@ApiTags('Departments')
@ApiBearerAuth()
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Get()
  @Can.Anyone()
  findAll() {
    return this.departmentsService.findAll();
  }

  @Get(':id')
  @Can.Anyone()
  findOne(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.departmentsService.findOne(id);
  }

  @Post()
  @Can(AccessPolicy, 'manageHr')
  create(@Body({ schema: createDepartmentSchema }) body: CreateDepartmentInput) {
    return this.departmentsService.create(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageHr')
  update(
    @Param('id', { schema: positiveIntParamSchema }) id: number,
    @Body({ schema: updateDepartmentSchema }) body: UpdateDepartmentInput,
  ) {
    return this.departmentsService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(AccessPolicy, 'manageHr')
  remove(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.departmentsService.remove(id);
  }
}
