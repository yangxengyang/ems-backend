import { PasswordHasher } from '@nestjs/authentication';
import mysql from 'mysql2/promise';
import { envSchema } from '../config/env.schema.js';
import { LeaveTypeEntity } from '../leave-types/entities/leave-type.entity.js';
import { RoleEntity } from '../roles/entities/role.entity.js';
import { DEFAULT_ROLES, ROLE_NAMES } from '../roles/role-names.js';
import { WorkScheduleEntity } from '../schedules/entities/work-schedule.entity.js';
import { UserEntity } from '../users/entities/user.entity.js';
import { AppDataSource } from './data-source.js';

const DEFAULT_LEAVE_TYPES = [
  {
    name: 'Annual Leave',
    code: 'AL',
    defaultDays: '15.0',
    isPaid: true,
    requiresApproval: true,
    isActive: true,
  },
  {
    name: 'Sick Leave',
    code: 'SL',
    defaultDays: '30.0',
    isPaid: true,
    requiresApproval: true,
    isActive: true,
  },
  {
    name: 'Unpaid Leave',
    code: 'UL',
    defaultDays: '0.0',
    isPaid: false,
    requiresApproval: true,
    isActive: true,
  },
];

async function ensureDatabaseExists(env: ReturnType<typeof envSchema.parse>): Promise<void> {
  if (!/^[a-zA-Z0-9_]+$/.test(env.DB_DATABASE)) {
    return;
  }
  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USERNAME,
    password: env.DB_PASSWORD,
  });
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.DB_DATABASE}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await conn.end();
  }
}

async function runSeed() {
  const env = envSchema.parse(process.env);
  await ensureDatabaseExists(env);
  await AppDataSource.initialize();

  try {
    await AppDataSource.runMigrations();

    const roleRepo = AppDataSource.getRepository(RoleEntity);
    for (const r of DEFAULT_ROLES) {
      const existing = await roleRepo.findOneBy({ name: r.name });
      if (!existing) {
        await roleRepo.save(roleRepo.create(r));
      }
    }

    const scheduleRepo = AppDataSource.getRepository(WorkScheduleEntity);
    const defaultSchedule = await scheduleRepo.findOneBy({ name: 'Standard Day Shift' });
    if (!defaultSchedule) {
      await scheduleRepo.save(
        scheduleRepo.create({
          name: 'Standard Day Shift',
          startTime: '08:00:00',
          endTime: '17:00:00',
          crossesMidnight: false,
          graceMinutes: 15,
          breakMinutes: 60,
          isActive: true,
        }),
      );
    }

    const leaveTypeRepo = AppDataSource.getRepository(LeaveTypeEntity);
    for (const lt of DEFAULT_LEAVE_TYPES) {
      const existing = await leaveTypeRepo.findOneBy({ code: lt.code });
      if (!existing) {
        await leaveTypeRepo.save(leaveTypeRepo.create(lt));
      }
    }

    const adminRole = await roleRepo.findOneByOrFail({ name: ROLE_NAMES.ADMIN });
    const userRepo = AppDataSource.getRepository(UserEntity);
    const existingAdmin = await userRepo.findOneBy({ email: env.SEED_ADMIN_EMAIL.toLowerCase() });

    if (!existingAdmin) {
      const hasher = new PasswordHasher();
      const passwordHash = await hasher.hash(env.SEED_ADMIN_PASSWORD);
      await userRepo.save(
        userRepo.create({
          roleId: adminRole.id,
          email: env.SEED_ADMIN_EMAIL.toLowerCase(),
          password: passwordHash,
          isActive: true,
        }),
      );
      console.log(`Seeded initial Admin user: ${env.SEED_ADMIN_EMAIL}`);
    } else {
      console.log(`Admin user already exists: ${env.SEED_ADMIN_EMAIL}`);
    }

    console.log('Database migration and seed completed.');
  } finally {
    await AppDataSource.destroy();
  }
}

await runSeed();
