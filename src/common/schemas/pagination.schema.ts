import { z } from 'zod';

export const positiveIntParamSchema = z.coerce.number().int().positive();

export const positiveBigIntStringParamSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d*$/, 'Must be a positive integer ID');

export const dateOnlySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date')
  .refine((val) => {
    const [y, m, d] = val.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() + 1 === m && dt.getUTCDate() === d;
  }, 'Invalid calendar date');

export const timeStringSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/, 'Expected HH:mm or HH:mm:ss time');

export const cursorPaginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  after: z.coerce.number().int().nonnegative().optional(),
});

export type CursorPaginationQuery = z.infer<typeof cursorPaginationQuerySchema>;
