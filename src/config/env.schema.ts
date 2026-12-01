import { z } from 'zod';

const DEV_FALLBACK_JWT_SECRET = 'ems-dev-only-jwt-secret-key-at-least-32-bytes-long!';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    APP_TIMEZONE: z.string().trim().min(1).default('Asia/Vientiane'),
    CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),

    DB_HOST: z.string().trim().min(1).default('127.0.0.1'),
    DB_PORT: z.coerce.number().int().positive().default(3306),
    DB_USERNAME: z.string().trim().min(1).default('root'),
    DB_PASSWORD: z.string().default(''),
    DB_DATABASE: z.string().trim().min(1).default('ems_db'),
    DB_LOGGING: z.stringbool().default(false),

    JWT_SECRET: z.string().optional(),
    JWT_ACCESS_TTL: z.string().trim().min(2).default('15m'),
    JWT_REFRESH_TTL: z.string().trim().min(2).default('14d'),

    THROTTLE_LIMIT: z.coerce.number().int().positive().default(120),

    SEED_ADMIN_EMAIL: z.email().default('admin@ems.local'),
    SEED_ADMIN_PASSWORD: z.string().min(8).default('Admin@123456'),
  })
  .transform((env, ctx) => {
    const jwtSecret =
      env.JWT_SECRET ?? (env.NODE_ENV === 'production' ? undefined : DEV_FALLBACK_JWT_SECRET);

    if (!jwtSecret || Buffer.byteLength(jwtSecret, 'utf8') < 32) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET is required and must be at least 32 bytes for HS256',
      });
      return z.NEVER;
    }

    return {
      ...env,
      JWT_SECRET: jwtSecret,
    };
  });

export type AppEnv = z.infer<typeof envSchema>;
