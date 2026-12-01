import { z } from 'zod';

export const createRoleSchema = z.object({
  name: z.string().trim().min(1).max(50),
  description: z.string().trim().max(255).optional(),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;

export const updateRoleSchema = createRoleSchema.partial();

export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
