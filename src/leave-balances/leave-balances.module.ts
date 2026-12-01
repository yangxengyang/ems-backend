import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { LeaveTypeEntity } from '../leave-types/entities/leave-type.entity.js';
import { LeaveBalanceEntity } from './entities/leave-balance.entity.js';
import { LeaveBalancesController } from './leave-balances.controller.js';
import { LeaveBalancesService } from './leave-balances.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([LeaveBalanceEntity, EmployeeEntity, LeaveTypeEntity])],
  controllers: [LeaveBalancesController],
  providers: [LeaveBalancesService],
  exports: [LeaveBalancesService],
})
export class LeaveBalancesModule {}
