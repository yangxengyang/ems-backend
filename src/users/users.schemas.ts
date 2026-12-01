import { z } from 'zod';
import { cursorPaginationQuerySchema } from '../common/schemas/pagination.schema.js';

export const createUserSchema = z.object({
  email: z.email().trim().toLowerCase().max(150),
  password: z.string().min(8).max(128),
  roleId: z.number().int().positive(),
  isActive: z.boolean().optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  email: z.email().trim().toLowerCase().max(150).optional(),
  password: z.string().min(8).max(128).optional(),
  roleId: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const listUsersQuerySchema = cursorPaginationQuerySchema.extend({
  roleId: z.coerce.number().int().positive().optional(),
  isActive: z.stringbool().optional(),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const changeOwnPasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export type ChangeOwnPasswordInput = z.infer<typeof changeOwnPasswordSchema>;
