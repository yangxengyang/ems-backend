import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DepartmentEntity } from '../../departments/entities/department.entity.js';
import { PositionEntity } from '../../positions/entities/position.entity.js';
import { WorkScheduleEntity } from '../../schedules/entities/work-schedule.entity.js';
import { UserEntity } from '../../users/entities/user.entity.js';

export type Gender = 'Male' | 'Female' | 'Other';
export type EmploymentStatus = 'Active' | 'Inactive' | 'Resigned';

@Entity({ name: 'employees' })
@Index('idx_employees_department_id', ['departmentId'])
@Index('idx_employees_position_id', ['positionId'])
@Index('idx_employees_schedule_id', ['scheduleId'])
@Index('idx_employees_employment_status', ['employmentStatus'])
export class EmployeeEntity {
  @PrimaryGeneratedColumn({ type: 'int' })
  id: number;

  @Column({ name: 'user_id', type: 'int', unique: true, nullable: true })
  userId: number | null;

  @OneToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user?: UserEntity | null;

  @Column({ name: 'department_id', type: 'int', nullable: true })
  departmentId: number | null;

  @ManyToOne(() => DepartmentEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'department_id' })
  department?: DepartmentEntity | null;

  @Column({ name: 'position_id', type: 'int', nullable: true })
  positionId: number | null;

  @ManyToOne(() => PositionEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'position_id' })
  position?: PositionEntity | null;

  @Column({ name: 'schedule_id', type: 'int', nullable: true })
  scheduleId: number | null;

  @ManyToOne(() => WorkScheduleEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'schedule_id' })
  schedule?: WorkScheduleEntity | null;

  @Column({ name: 'employee_code', type: 'varchar', length: 50, unique: true })
  employeeCode: string;

  @Column({ name: 'first_name', type: 'varchar', length: 100 })
  firstName: string;

  @Column({ name: 'last_name', type: 'varchar', length: 100 })
  lastName: string;

  @Column({ type: 'varchar', length: 10, nullable: true })
  gender: Gender | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 150, unique: true, nullable: true })
  email: string | null;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ name: 'hire_date', type: 'date' })
  hireDate: string;

  @Column({ name: 'employment_status', type: 'varchar', length: 20, default: 'Active' })
  employmentStatus: EmploymentStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt: Date;
}
