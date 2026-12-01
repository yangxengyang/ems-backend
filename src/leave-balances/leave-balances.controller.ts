import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveIntParamSchema } from '../common/schemas/pagination.schema.js';
import {
  initializeYearBalancesSchema,
  type InitializeYearBalancesInput,
  listLeaveBalancesQuerySchema,
  type ListLeaveBalancesQuery,
  myLeaveBalancesQuerySchema,
  type MyLeaveBalancesQuery,
  updateLeaveBalanceSchema,
  type UpdateLeaveBalanceInput,
  upsertLeaveBalanceSchema,
  type UpsertLeaveBalanceInput,
} from './leave-balances.schemas.js';
import { LeaveBalancesService } from './leave-balances.service.js';

@ApiTags('Leave Balances')
@ApiBearerAuth()
@Controller('leave-balances')
export class LeaveBalancesController {
  constructor(private readonly leaveBalancesService: LeaveBalancesService) {}

  @Get('me')
  @Can.Anyone()
  listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: myLeaveBalancesQuerySchema }) query: MyLeaveBalancesQuery,
  ) {
    return this.leaveBalancesService.listMine(user.employeeId, query);
  }

  @Post('initialize-year')
  @HttpCode(200)
  @Can(AccessPolicy, 'manageHr')
  initializeYear(@Body({ schema: initializeYearBalancesSchema }) body: InitializeYearBalancesInput) {
    return this.leaveBalancesService.initializeYear(body);
  }

  @Get()
  @Can(AccessPolicy, 'manageHr')
  list(@Query({ schema: listLeaveBalancesQuerySchema }) query: ListLeaveBalancesQuery) {
    return this.leaveBalancesService.list(query);
  }

  @Post()
  @Can(AccessPolicy, 'manageHr')
  upsert(@Body({ schema: upsertLeaveBalanceSchema }) body: UpsertLeaveBalanceInput) {
    return this.leaveBalancesService.upsert(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageHr')
  update(
    @Param('id', { schema: positiveIntParamSchema }) id: number,
    @Body({ schema: updateLeaveBalanceSchema }) body: UpdateLeaveBalanceInput,
  ) {
    return this.leaveBalancesService.update(id, body);
  }
}
