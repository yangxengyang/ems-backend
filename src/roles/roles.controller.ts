import { Can } from '@nestjs/authorization';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveIntParamSchema } from '../common/schemas/pagination.schema.js';
import {
  createRoleSchema,
  type CreateRoleInput,
  updateRoleSchema,
  type UpdateRoleInput,
} from './roles.schemas.js';
import { RolesService } from './roles.service.js';

@ApiTags('Roles')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @Can(AccessPolicy, 'manageUsers')
  findAll() {
    return this.rolesService.findAll();
  }

  @Get(':id')
  @Can(AccessPolicy, 'manageUsers')
  findOne(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.rolesService.findOne(id);
  }

  @Post()
  @Can(AccessPolicy, 'manageRoles')
  create(@Body({ schema: createRoleSchema }) body: CreateRoleInput) {
    return this.rolesService.create(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageRoles')
  update(
    @Param('id', { schema: positiveIntParamSchema }) id: number,
    @Body({ schema: updateRoleSchema }) body: UpdateRoleInput,
  ) {
    return this.rolesService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(AccessPolicy, 'manageRoles')
  remove(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.rolesService.remove(id);
  }
}
