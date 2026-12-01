import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AttendanceEntity } from '../attendance/entities/attendance.entity.js';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { LeaveBalanceEntity } from '../leave-balances/entities/leave-balance.entity.js';
import { LeaveRequestEntity } from '../leaves/entities/leave-request.entity.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      EmployeeEntity,
      AttendanceEntity,
      LeaveBalanceEntity,
      LeaveRequestEntity,
    ]),
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
