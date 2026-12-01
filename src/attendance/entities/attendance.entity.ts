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
import { WorkScheduleEntity } from '../../schedules/entities/work-schedule.entity.js';

export type AttendanceStatus =
  | 'Present'
  | 'Late'
  | 'HalfDay'
  | 'Absent'
  | 'OnLeave'
  | 'Holiday';

@Entity({ name: 'attendance' })
@Index('uq_attendance_employee_work_date', ['employeeId', 'workDate'], { unique: true })
@Index('idx_attendance_work_date', ['workDate'])
@Index('idx_attendance_status', ['status'])
export class AttendanceEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: string;

  @Column({ name: 'employee_id', type: 'int' })
  employeeId: number;

  @ManyToOne(() => EmployeeEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee?: EmployeeEntity;

  @Column({ name: 'schedule_id', type: 'int', nullable: true })
  scheduleId: number | null;

  @ManyToOne(() => WorkScheduleEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'schedule_id' })
  schedule?: WorkScheduleEntity | null;

  @Column({ name: 'work_date', type: 'date' })
  workDate: string;

  @Column({ name: 'clock_in_at', type: 'datetime', nullable: true })
  clockInAt: Date | null;

  @Column({ name: 'clock_out_at', type: 'datetime', nullable: true })
  clockOutAt: Date | null;

  @Column({ type: 'varchar', length: 20, default: 'Present' })
  status: AttendanceStatus;

  @Column({ name: 'late_minutes', type: 'int', default: 0 })
  lateMinutes: number;

  @Column({ name: 'worked_minutes', type: 'int', default: 0 })
  workedMinutes: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  notes: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt: Date;
}
