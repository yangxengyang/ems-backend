import { Can } from '@nestjs/authorization';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import {
  attendanceSummaryQuerySchema,
  type AttendanceSummaryQuery,
  leaveSummaryQuerySchema,
  type LeaveSummaryQuery,
} from './reports.schemas.js';
import { ReportsService } from './reports.service.js';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('overview')
  @Can(AccessPolicy, 'viewReports')
  overview() {
    return this.reportsService.getOverview();
  }

  @Get('attendance-summary')
  @Can(AccessPolicy, 'viewReports')
  attendanceSummary(@Query({ schema: attendanceSummaryQuerySchema }) query: AttendanceSummaryQuery) {
    return this.reportsService.getAttendanceSummary(query);
  }

  @Get('leave-summary')
  @Can(AccessPolicy, 'viewReports')
  leaveSummary(@Query({ schema: leaveSummaryQuerySchema }) query: LeaveSummaryQuery) {
    return this.reportsService.getLeaveSummary(query);
  }
}
