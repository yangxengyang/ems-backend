import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { AppEnv } from '../config/env.schema.js';
import { ALL_ENTITIES } from './entities.js';
import { InitialEmsSchema1732924800000 } from './migrations/1732924800000-InitialEmsSchema.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) => ({
        type: 'mysql' as const,
        host: config.get('DB_HOST', { infer: true }),
        port: config.get('DB_PORT', { infer: true }),
        username: config.get('DB_USERNAME', { infer: true }),
        password: config.get('DB_PASSWORD', { infer: true }),
        database: config.get('DB_DATABASE', { infer: true }),
        timezone: 'Z',
        entities: ALL_ENTITIES,
        autoLoadEntities: true,
        synchronize: false,
        migrations: [InitialEmsSchema1732924800000],
        logging: config.get('DB_LOGGING', { infer: true }),
      }),
    }),
  ],
})
export class DatabaseModule {}
