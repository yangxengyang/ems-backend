import { z } from 'zod';

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase().max(150),
  password: z.string().min(1).max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;
