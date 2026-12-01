import { z } from 'zod';

const halfDayStepNumber = z
  .number()
  .min(0)
  .max(365)
  .refine((n) => Number.isInteger(n * 2), 'Must be in increments of 0.5 days');

export const createLeaveTypeSchema = z.object({
  name: z.string().trim().min(1).max(100),
  code: z.string().trim().toUpperCase().min(1).max(30),
  defaultDays: halfDayStepNumber.default(0),
  isPaid: z.boolean().default(true),
  requiresApproval: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export type CreateLeaveTypeInput = z.infer<typeof createLeaveTypeSchema>;

export const updateLeaveTypeSchema = createLeaveTypeSchema.partial();

export type UpdateLeaveTypeInput = z.infer<typeof updateLeaveTypeSchema>;

export const listLeaveTypesQuerySchema = z.object({
  isActive: z.stringbool().optional(),
});

export type ListLeaveTypesQuery = z.infer<typeof listLeaveTypesQuerySchema>;
