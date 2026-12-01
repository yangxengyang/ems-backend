import { z } from 'zod';
import {
  dateOnlySchema,
  positiveBigIntStringParamSchema,
} from '../common/schemas/pagination.schema.js';

export const leaveRequestStatusEnum = z.enum(['Pending', 'Approved', 'Rejected', 'Cancelled']);

export const createLeaveRequestSchema = z.object({
  leaveTypeId: z.number().int().positive(),
  startDate: dateOnlySchema,
  endDate: dateOnlySchema,
  isHalfDay: z.boolean().default(false),
  reason: z.string().trim().max(2000).optional(),
});

export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;

export const reviewLeaveRequestSchema = z.object({
  reviewNote: z.string().trim().max(255).optional(),
});

export type ReviewLeaveRequestInput = z.infer<typeof reviewLeaveRequestSchema>;

export const listLeaveRequestsQuerySchema = z.object({
  employeeId: z.coerce.number().int().positive().optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  leaveTypeId: z.coerce.number().int().positive().optional(),
  status: leaveRequestStatusEnum.optional(),
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  after: positiveBigIntStringParamSchema.optional(),
});

export type ListLeaveRequestsQuery = z.infer<typeof listLeaveRequestsQuerySchema>;

export const listMyLeaveRequestsQuerySchema = z.object({
  status: leaveRequestStatusEnum.optional(),
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  after: positiveBigIntStringParamSchema.optional(),
});

export type ListMyLeaveRequestsQuery = z.infer<typeof listMyLeaveRequestsQuerySchema>;
