import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveIntParamSchema } from '../common/schemas/pagination.schema.js';
import {
  changeOwnPasswordSchema,
  type ChangeOwnPasswordInput,
  createUserSchema,
  type CreateUserInput,
  listUsersQuerySchema,
  type ListUsersQuery,
  updateUserSchema,
  type UpdateUserInput,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post('me/change-password')
  @HttpCode(204)
  @Can.Anyone()
  changeOwnPassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: changeOwnPasswordSchema }) body: ChangeOwnPasswordInput,
  ) {
    return this.usersService.changeOwnPassword(user.id, body);
  }

  @Get()
  @Can(AccessPolicy, 'manageUsers')
  list(@Query({ schema: listUsersQuerySchema }) query: ListUsersQuery) {
    return this.usersService.list(query);
  }

  @Get(':id')
  @Can(AccessPolicy, 'manageUsers')
  findOne(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.usersService.findOne(id);
  }

  @Post()
  @Can(AccessPolicy, 'manageUsers')
  create(@Body({ schema: createUserSchema }) body: CreateUserInput) {
    return this.usersService.create(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageUsers')
  update(
    @Param('id', { schema: positiveIntParamSchema }) id: number,
    @Body({ schema: updateUserSchema }) body: UpdateUserInput,
  ) {
    return this.usersService.update(id, body);
  }
}
