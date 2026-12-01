import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AttendanceEntity } from '../attendance/entities/attendance.entity.js';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { HolidaysModule } from '../holidays/holidays.module.js';
import { LeaveBalanceEntity } from '../leave-balances/entities/leave-balance.entity.js';
import { LeaveTypeEntity } from '../leave-types/entities/leave-type.entity.js';
import { LeaveRequestEntity } from './entities/leave-request.entity.js';
import { LeavesController } from './leaves.controller.js';
import { LeavesService } from './leaves.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LeaveRequestEntity,
      LeaveBalanceEntity,
      LeaveTypeEntity,
      EmployeeEntity,
      AttendanceEntity,
    ]),
    HolidaysModule,
  ],
  controllers: [LeavesController],
  providers: [LeavesService],
  exports: [LeavesService],
})
export class LeavesModule {}
