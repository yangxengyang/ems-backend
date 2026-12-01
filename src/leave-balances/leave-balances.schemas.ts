import { z } from 'zod';

const halfDayStepNumber = z
  .number()
  .min(0)
  .max(365)
  .refine((n) => Number.isInteger(n * 2), 'Must be in increments of 0.5 days');

export const upsertLeaveBalanceSchema = z.object({
  employeeId: z.number().int().positive(),
  leaveTypeId: z.number().int().positive(),
  leaveYear: z.number().int().min(2000).max(2100),
  allocatedDays: halfDayStepNumber,
});

export type UpsertLeaveBalanceInput = z.infer<typeof upsertLeaveBalanceSchema>;

export const updateLeaveBalanceSchema = z.object({
  allocatedDays: halfDayStepNumber,
});

export type UpdateLeaveBalanceInput = z.infer<typeof updateLeaveBalanceSchema>;

export const initializeYearBalancesSchema = z.object({
  leaveYear: z.number().int().min(2000).max(2100),
});

export type InitializeYearBalancesInput = z.infer<typeof initializeYearBalancesSchema>;

export const listLeaveBalancesQuerySchema = z.object({
  employeeId: z.coerce.number().int().positive().optional(),
  leaveTypeId: z.coerce.number().int().positive().optional(),
  leaveYear: z.coerce.number().int().min(2000).max(2100).optional(),
});

export type ListLeaveBalancesQuery = z.infer<typeof listLeaveBalancesQuerySchema>;

export const myLeaveBalancesQuerySchema = z.object({
  leaveYear: z.coerce.number().int().min(2000).max(2100).optional(),
});

export type MyLeaveBalancesQuery = z.infer<typeof myLeaveBalancesQuerySchema>;
