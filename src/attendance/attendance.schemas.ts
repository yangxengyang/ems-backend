import { z } from 'zod';
import {
  dateOnlySchema,
  positiveBigIntStringParamSchema,
} from '../common/schemas/pagination.schema.js';

export const attendanceStatusEnum = z.enum([
  'Present',
  'Late',
  'HalfDay',
  'Absent',
  'OnLeave',
  'Holiday',
]);

export const clockActionSchema = z.object({
  notes: z.string().trim().max(255).optional(),
});

export type ClockActionInput = z.infer<typeof clockActionSchema>;

export const adminCreateAttendanceSchema = z.object({
  employeeId: z.number().int().positive(),
  scheduleId: z.number().int().positive().nullable().optional(),
  workDate: dateOnlySchema,
  clockInAt: z.iso.datetime().nullable().optional(),
  clockOutAt: z.iso.datetime().nullable().optional(),
  status: attendanceStatusEnum.optional(),
  lateMinutes: z.number().int().min(0).optional(),
  workedMinutes: z.number().int().min(0).optional(),
  notes: z.string().trim().max(255).nullable().optional(),
});

export type AdminCreateAttendanceInput = z.infer<typeof adminCreateAttendanceSchema>;

export const adminUpdateAttendanceSchema = z.object({
  scheduleId: z.number().int().positive().nullable().optional(),
  clockInAt: z.iso.datetime().nullable().optional(),
  clockOutAt: z.iso.datetime().nullable().optional(),
  status: attendanceStatusEnum.optional(),
  lateMinutes: z.number().int().min(0).optional(),
  workedMinutes: z.number().int().min(0).optional(),
  notes: z.string().trim().max(255).nullable().optional(),
});

export type AdminUpdateAttendanceInput = z.infer<typeof adminUpdateAttendanceSchema>;

export const listAttendanceQuerySchema = z.object({
  employeeId: z.coerce.number().int().positive().optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
  status: attendanceStatusEnum.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  after: positiveBigIntStringParamSchema.optional(),
});

export type ListAttendanceQuery = z.infer<typeof listAttendanceQuerySchema>;

export const listMyAttendanceQuerySchema = z.object({
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
  status: attendanceStatusEnum.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  after: positiveBigIntStringParamSchema.optional(),
});

export type ListMyAttendanceQuery = z.infer<typeof listMyAttendanceQuerySchema>;

export const reconcileDateSchema = z.object({
  workDate: dateOnlySchema,
});

export type ReconcileDateInput = z.infer<typeof reconcileDateSchema>;
