import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { HolidaysModule } from '../holidays/holidays.module.js';
import { WorkScheduleEntity } from '../schedules/entities/work-schedule.entity.js';
import { AttendanceController } from './attendance.controller.js';
import { AttendanceService } from './attendance.service.js';
import { AttendanceEntity } from './entities/attendance.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([AttendanceEntity, EmployeeEntity, WorkScheduleEntity]),
    HolidaysModule,
  ],
  controllers: [AttendanceController],
  providers: [AttendanceService],
  exports: [AttendanceService],
})
export class AttendanceModule {}
