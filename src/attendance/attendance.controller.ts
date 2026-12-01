import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveBigIntStringParamSchema } from '../common/schemas/pagination.schema.js';
import {
  adminCreateAttendanceSchema,
  type AdminCreateAttendanceInput,
  adminUpdateAttendanceSchema,
  type AdminUpdateAttendanceInput,
  clockActionSchema,
  type ClockActionInput,
  listAttendanceQuerySchema,
  type ListAttendanceQuery,
  listMyAttendanceQuerySchema,
  type ListMyAttendanceQuery,
  reconcileDateSchema,
  type ReconcileDateInput,
} from './attendance.schemas.js';
import { AttendanceService } from './attendance.service.js';

@ApiTags('Attendance')
@ApiBearerAuth()
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post('clock-in')
  @HttpCode(200)
  @Can.Anyone()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  clockIn(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: clockActionSchema }) body: ClockActionInput,
  ) {
    return this.attendanceService.clockIn(user.employeeId, body);
  }

  @Post('clock-out')
  @HttpCode(200)
  @Can.Anyone()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  clockOut(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: clockActionSchema }) body: ClockActionInput,
  ) {
    return this.attendanceService.clockOut(user.employeeId, body);
  }

  @Get('me')
  @Can.Anyone()
  listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: listMyAttendanceQuerySchema }) query: ListMyAttendanceQuery,
  ) {
    return this.attendanceService.listMine(user.employeeId, query);
  }

  @Post('reconcile')
  @HttpCode(200)
  @Can(AccessPolicy, 'manageHr')
  reconcile(@Body({ schema: reconcileDateSchema }) body: ReconcileDateInput) {
    return this.attendanceService.reconcileDate(body.workDate);
  }

  @Get()
  @Can(AccessPolicy, 'manageHr')
  list(@Query({ schema: listAttendanceQuerySchema }) query: ListAttendanceQuery) {
    return this.attendanceService.list(query);
  }

  @Get(':id')
  @Can(AccessPolicy, 'manageHr')
  findOne(@Param('id', { schema: positiveBigIntStringParamSchema }) id: string) {
    return this.attendanceService.findOne(id);
  }

  @Post()
  @Can(AccessPolicy, 'manageHr')
  adminCreate(@Body({ schema: adminCreateAttendanceSchema }) body: AdminCreateAttendanceInput) {
    return this.attendanceService.adminCreate(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageHr')
  adminUpdate(
    @Param('id', { schema: positiveBigIntStringParamSchema }) id: string,
    @Body({ schema: adminUpdateAttendanceSchema }) body: AdminUpdateAttendanceInput,
  ) {
    return this.attendanceService.adminUpdate(id, body);
  }
}
