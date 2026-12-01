import { z } from 'zod';
import { timeStringSchema } from '../common/schemas/pagination.schema.js';

export const createScheduleSchema = z.object({
  name: z.string().trim().min(1).max(100),
  startTime: timeStringSchema,
  endTime: timeStringSchema,
  crossesMidnight: z.boolean().default(false),
  graceMinutes: z.number().int().min(0).max(240).default(0),
  breakMinutes: z.number().int().min(0).max(360).default(60),
  isActive: z.boolean().default(true),
});

export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;

export const updateScheduleSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  startTime: timeStringSchema.optional(),
  endTime: timeStringSchema.optional(),
  crossesMidnight: z.boolean().optional(),
  graceMinutes: z.number().int().min(0).max(240).optional(),
  breakMinutes: z.number().int().min(0).max(360).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateScheduleInput = z.infer<typeof updateScheduleSchema>;

export const listSchedulesQuerySchema = z.object({
  isActive: z.stringbool().optional(),
});

export type ListSchedulesQuery = z.infer<typeof listSchedulesQuerySchema>;
