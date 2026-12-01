import {
  AuthenticationModule,
  PasswordHasher,
  Public,
  type Duration,
} from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { Controller, Get, type INestApplication, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppController } from '../src/app.controller.js';
import { AppService } from '../src/app.service.js';
import { AuthController } from '../src/auth/auth.controller.js';
import { AuthService } from '../src/auth/auth.service.js';
import type { AuthenticatedUser } from '../src/auth/auth.types.js';
import { JwtAuthProvider } from '../src/auth/jwt-auth.provider.js';
import { AccessPolicy } from '../src/auth/policies/access.policy.js';
import { RateLimitModule } from '../src/common/rate-limit.module.js';
import { type AppEnv, envSchema } from '../src/config/env.schema.js';
import { RolesController } from '../src/roles/roles.controller.js';
import { RolesService } from '../src/roles/roles.service.js';
import { configureApp } from '../src/setup-app.js';
import { UsersService } from '../src/users/users.service.js';

@Public()
@Controller()
class TestHealthController {
  @Get('health')
  live() {
    return { status: 'ok' };
  }
}

describe('EMS HTTP Pipeline & Auth RBAC (e2e)', () => {
  let app: INestApplication<App>;
  const hasher = new PasswordHasher({ logN: 10 });
  let adminHash: string;
  let employeeHash: string;

  const adminUser: AuthenticatedUser = {
    id: 1,
    email: 'admin@ems.local',
    roleId: 1,
    roleName: 'Admin',
    isActive: true,
    employeeId: null,
  };

  const employeeUser: AuthenticatedUser = {
    id: 2,
    email: 'emp@ems.local',
    roleId: 4,
    roleName: 'Employee',
    isActive: true,
    employeeId: 101,
  };

  beforeAll(async () => {
    adminHash = await hasher.hash('Admin@123456');
    employeeHash = await hasher.hash('Employee@123456');

    const mockUsersService: Partial<UsersService> = {
      findCredentialsByEmail: vi.fn(async (email: string) => {
        if (email === adminUser.email) return { user: adminUser, passwordHash: adminHash };
        if (email === employeeUser.email) return { user: employeeUser, passwordHash: employeeHash };
        return null;
      }),
      findAuthenticatedUserById: vi.fn(async (id: number) => {
        if (id === 1) return adminUser;
        if (id === 2) return employeeUser;
        return null;
      }),
      recordLogin: vi.fn(async () => undefined),
      findOne: vi.fn(async (id: number) => ({
        id,
        email: id === 1 ? adminUser.email : employeeUser.email,
        roleId: id === 1 ? 1 : 4,
        roleName: id === 1 ? 'Admin' : 'Employee',
        isActive: true,
        employeeId: id === 1 ? null : 101,
        lastLoginAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    };

    const mockRolesService: Partial<RolesService> = {
      findAll: vi.fn(async () => [
        { id: 1, name: 'Admin', description: 'Admin role', createdAt: new Date() },
      ]),
      create: vi.fn(async (input) => ({
        id: 5,
        name: input.name,
        description: input.description ?? null,
        createdAt: new Date(),
      })),
    };

    @Module({
      controllers: [AuthController, RolesController, AppController, TestHealthController],
      providers: [
        AppService,
        AuthService,
        JwtAuthProvider,
        AccessPolicy,
        { provide: UsersService, useValue: mockUsersService },
        { provide: RolesService, useValue: mockRolesService },
      ],
    })
    class TestFeatureModule {}

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validationSchema: envSchema,
        }),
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
        TestFeatureModule,
      ],
    })
      .overrideProvider(PasswordHasher)
      .useValue(hasher)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves /health outside /api prefix and /api public metadata', async () => {
    await request(app.getHttpServer()).get('/health').expect(200).expect({ status: 'ok' });

    const apiRes = await request(app.getHttpServer()).get('/api').expect(200);
    expect(apiRes.body).toMatchObject({ service: 'ems-backend', status: 'ok' });
  });

  it('serves OpenAPI specification at /docs-json including self-documented path', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);
    expect(res.body.paths['/docs-json']).toBeDefined();
    expect(res.body.paths['/api/auth/login']).toBeDefined();
  });

  it('validates login payload with StandardSchemaValidationPipe (400) and blocks unauthenticated /api/auth/me (401)', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: '' })
      .expect(400);
  });

  it('authenticates with 200 on POST /api/auth/login and enforces RBAC (403 for Employee, 201 for Admin)', async () => {
    const empLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'emp@ems.local', password: 'Employee@123456' })
      .expect(200);

    const empToken = empLogin.body.accessToken as string;
    expect(empToken).toBeTruthy();

    const meRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${empToken}`)
      .expect(200);
    expect(meRes.body.email).toBe('emp@ems.local');

    // Employee denied creating a role (403)
    await request(app.getHttpServer())
      .post('/api/roles')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ name: 'Auditor' })
      .expect(403);

    // Admin allowed creating a role (201)
    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@ems.local', password: 'Admin@123456' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/roles')
      .set('Authorization', `Bearer ${adminLogin.body.accessToken as string}`)
      .send({ name: 'Auditor', description: 'Read-only auditor' })
      .expect(201);
  });
});
