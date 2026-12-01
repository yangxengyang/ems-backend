import { AttendanceEntity } from '../attendance/entities/attendance.entity.js';
import { DepartmentEntity } from '../departments/entities/department.entity.js';
import { EmployeeEntity } from '../employees/entities/employee.entity.js';
import { HolidayEntity } from '../holidays/entities/holiday.entity.js';
import { LeaveBalanceEntity } from '../leave-balances/entities/leave-balance.entity.js';
import { LeaveTypeEntity } from '../leave-types/entities/leave-type.entity.js';
import { LeaveRequestEntity } from '../leaves/entities/leave-request.entity.js';
import { PositionEntity } from '../positions/entities/position.entity.js';
import { RoleEntity } from '../roles/entities/role.entity.js';
import { WorkScheduleEntity } from '../schedules/entities/work-schedule.entity.js';
import { UserEntity } from '../users/entities/user.entity.js';

export const ALL_ENTITIES = [
  RoleEntity,
  UserEntity,
  DepartmentEntity,
  PositionEntity,
  WorkScheduleEntity,
  EmployeeEntity,
  HolidayEntity,
  AttendanceEntity,
  LeaveTypeEntity,
  LeaveBalanceEntity,
  LeaveRequestEntity,
];
