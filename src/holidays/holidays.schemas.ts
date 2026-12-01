import { z } from 'zod';
import { dateOnlySchema } from '../common/schemas/pagination.schema.js';

export const createHolidaySchema = z.object({
  holidayDate: dateOnlySchema,
  name: z.string().trim().min(1).max(150),
  isRecurring: z.boolean().default(false),
});

export type CreateHolidayInput = z.infer<typeof createHolidaySchema>;

export const updateHolidaySchema = createHolidaySchema.partial();

export type UpdateHolidayInput = z.infer<typeof updateHolidaySchema>;

export const listHolidaysQuerySchema = z.object({
  year: z.coerce.number().int().min(1970).max(2100).optional(),
});

export type ListHolidaysQuery = z.infer<typeof listHolidaysQuerySchema>;
