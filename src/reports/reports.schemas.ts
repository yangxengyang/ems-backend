import { z } from 'zod';
import { dateOnlySchema } from '../common/schemas/pagination.schema.js';

export const attendanceSummaryQuerySchema = z.object({
  startDate: dateOnlySchema,
  endDate: dateOnlySchema,
  departmentId: z.coerce.number().int().positive().optional(),
});

export type AttendanceSummaryQuery = z.infer<typeof attendanceSummaryQuerySchema>;

export const leaveSummaryQuerySchema = z.object({
  leaveYear: z.coerce.number().int().min(2000).max(2100),
  departmentId: z.coerce.number().int().positive().optional(),
});

export type LeaveSummaryQuery = z.infer<typeof leaveSummaryQuerySchema>;
