import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EmployeeEntity } from '../../employees/entities/employee.entity.js';
import { LeaveTypeEntity } from '../../leave-types/entities/leave-type.entity.js';

@Entity({ name: 'leave_balances' })
@Index('uq_leave_balances_emp_type_year', ['employeeId', 'leaveTypeId', 'leaveYear'], {
  unique: true,
})
@Index('idx_leave_balances_leave_year', ['leaveYear'])
export class LeaveBalanceEntity {
  @PrimaryGeneratedColumn({ type: 'int' })
  id: number;

  @Column({ name: 'employee_id', type: 'int' })
  employeeId: number;

  @ManyToOne(() => EmployeeEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employee_id' })
  employee?: EmployeeEntity;

  @Column({ name: 'leave_type_id', type: 'int' })
  leaveTypeId: number;

  @ManyToOne(() => LeaveTypeEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'leave_type_id' })
  leaveType?: LeaveTypeEntity;

  @Column({ name: 'leave_year', type: 'smallint' })
  leaveYear: number;

  @Column({ name: 'allocated_days', type: 'decimal', precision: 5, scale: 1, default: '0.0' })
  allocatedDays: string;

  @Column({ name: 'used_days', type: 'decimal', precision: 5, scale: 1, default: '0.0' })
  usedDays: string;

  @Column({ name: 'pending_days', type: 'decimal', precision: 5, scale: 1, default: '0.0' })
  pendingDays: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt: Date;
}
