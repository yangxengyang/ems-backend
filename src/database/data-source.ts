import { DataSource } from 'typeorm';
import { envSchema } from '../config/env.schema.js';
import { ALL_ENTITIES } from './entities.js';
import { InitialEmsSchema1732924800000 } from './migrations/1732924800000-InitialEmsSchema.js';

const env = envSchema.parse(process.env);

export const AppDataSource = new DataSource({
  type: 'mysql',
  host: env.DB_HOST,
  port: env.DB_PORT,
  username: env.DB_USERNAME,
  password: env.DB_PASSWORD,
  database: env.DB_DATABASE,
  timezone: 'Z',
  entities: ALL_ENTITIES,
  migrations: [InitialEmsSchema1732924800000],
  synchronize: false,
  logging: env.DB_LOGGING,
});
