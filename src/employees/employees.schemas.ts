import { z } from 'zod';
import {
  cursorPaginationQuerySchema,
  dateOnlySchema,
} from '../common/schemas/pagination.schema.js';

export const genderEnum = z.enum(['Male', 'Female', 'Other']);
export const employmentStatusEnum = z.enum(['Active', 'Inactive', 'Resigned']);

export const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(1).max(50),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  gender: genderEnum.nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  email: z.email().trim().toLowerCase().max(150).nullable().optional(),
  address: z.string().trim().max(2000).nullable().optional(),
  hireDate: dateOnlySchema,
  employmentStatus: employmentStatusEnum.default('Active'),
  userId: z.number().int().positive().nullable().optional(),
  departmentId: z.number().int().positive().nullable().optional(),
  positionId: z.number().int().positive().nullable().optional(),
  scheduleId: z.number().int().positive().nullable().optional(),
  userAccount: z
    .object({
      email: z.email().trim().toLowerCase().max(150),
      password: z.string().min(8).max(128),
      roleId: z.number().int().positive(),
    })
    .optional(),
  initializeLeaveBalances: z.boolean().default(true),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const updateEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(1).max(50).optional(),
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  gender: genderEnum.nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  email: z.email().trim().toLowerCase().max(150).nullable().optional(),
  address: z.string().trim().max(2000).nullable().optional(),
  hireDate: dateOnlySchema.optional(),
  employmentStatus: employmentStatusEnum.optional(),
  userId: z.number().int().positive().nullable().optional(),
  departmentId: z.number().int().positive().nullable().optional(),
  positionId: z.number().int().positive().nullable().optional(),
  scheduleId: z.number().int().positive().nullable().optional(),
});

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const updateMyProfileSchema = z.object({
  phone: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(2000).nullable().optional(),
});

export type UpdateMyProfileInput = z.infer<typeof updateMyProfileSchema>;

export const listEmployeesQuerySchema = cursorPaginationQuerySchema.extend({
  departmentId: z.coerce.number().int().positive().optional(),
  positionId: z.coerce.number().int().positive().optional(),
  scheduleId: z.coerce.number().int().positive().optional(),
  employmentStatus: employmentStatusEnum.optional(),
  search: z.string().trim().min(1).max(100).optional(),
});

export type ListEmployeesQuery = z.infer<typeof listEmployeesQuerySchema>;
