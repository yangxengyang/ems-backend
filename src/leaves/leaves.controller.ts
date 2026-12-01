import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveBigIntStringParamSchema } from '../common/schemas/pagination.schema.js';
import {
  createLeaveRequestSchema,
  type CreateLeaveRequestInput,
  listLeaveRequestsQuerySchema,
  type ListLeaveRequestsQuery,
  listMyLeaveRequestsQuerySchema,
  type ListMyLeaveRequestsQuery,
  reviewLeaveRequestSchema,
  type ReviewLeaveRequestInput,
} from './leaves.schemas.js';
import { LeavesService } from './leaves.service.js';

@ApiTags('Leave Requests')
@ApiBearerAuth()
@Controller('leaves')
export class LeavesController {
  constructor(private readonly leavesService: LeavesService) {}

  @Get('me')
  @Can.Anyone()
  listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: listMyLeaveRequestsQuerySchema }) query: ListMyLeaveRequestsQuery,
  ) {
    return this.leavesService.listMine(user.employeeId, query);
  }

  @Post()
  @Can.Anyone()
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: createLeaveRequestSchema }) body: CreateLeaveRequestInput,
  ) {
    return this.leavesService.submit(user.employeeId, body);
  }

  @Get()
  @Can(AccessPolicy, 'reviewLeaves')
  list(@Query({ schema: listLeaveRequestsQuerySchema }) query: ListLeaveRequestsQuery) {
    return this.leavesService.list(query);
  }

  @Get(':id')
  @Can.Anyone()
  findOne(
    @Param('id', { schema: positiveBigIntStringParamSchema }) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.leavesService.findOneAuthorized(id, user);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @Can(AccessPolicy, 'reviewLeaves')
  approve(
    @Param('id', { schema: positiveBigIntStringParamSchema }) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: reviewLeaveRequestSchema }) body: ReviewLeaveRequestInput,
  ) {
    return this.leavesService.approve(id, user, body);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @Can(AccessPolicy, 'reviewLeaves')
  reject(
    @Param('id', { schema: positiveBigIntStringParamSchema }) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: reviewLeaveRequestSchema }) body: ReviewLeaveRequestInput,
  ) {
    return this.leavesService.reject(id, user, body);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @Can.Anyone()
  cancel(
    @Param('id', { schema: positiveBigIntStringParamSchema }) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: reviewLeaveRequestSchema }) body: ReviewLeaveRequestInput,
  ) {
    return this.leavesService.cancel(id, user, body);
  }
}
