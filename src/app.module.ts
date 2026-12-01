import { AuthenticationModule, type Duration } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AttendanceModule } from './attendance/attendance.module.js';
import { AuthModule } from './auth/auth.module.js';
import { RateLimitModule } from './common/rate-limit.module.js';
import { type AppEnv, envSchema } from './config/env.schema.js';
import { DatabaseModule } from './database/database.module.js';
import { DepartmentsModule } from './departments/departments.module.js';
import { EmployeesModule } from './employees/employees.module.js';
import { HealthModule } from './health/health.module.js';
import { HolidaysModule } from './holidays/holidays.module.js';
import { LeaveBalancesModule } from './leave-balances/leave-balances.module.js';
import { LeaveTypesModule } from './leave-types/leave-types.module.js';
import { LeavesModule } from './leaves/leaves.module.js';
import { PositionsModule } from './positions/positions.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { RolesModule } from './roles/roles.module.js';
import { SchedulesModule } from './schedules/schedules.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envSchema,
    }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) => ({
        accessToken: {
          key: config.get('JWT_SECRET', { infer: true }),
          ttl: config.get('JWT_ACCESS_TTL', { infer: true }) as Duration,
        },
        refreshToken: false,
      }),
    }),
    AuthorizationModule.forRoot(),
    RateLimitModule,
    HealthModule,
    AuthModule,
    RolesModule,
    UsersModule,
    DepartmentsModule,
    PositionsModule,
    SchedulesModule,
    HolidaysModule,
    EmployeesModule,
    AttendanceModule,
    LeaveTypesModule,
    LeaveBalancesModule,
    LeavesModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
