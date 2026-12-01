import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { AppEnv } from './config/env.schema.js';

export function configureApp(app: INestApplication): void {
  const configService = app.get<ConfigService<AppEnv, true>>(ConfigService);

  app.setGlobalPrefix('api', {
    exclude: ['health', 'ready'],
  });

  app.useGlobalPipes(new StandardSchemaValidationPipe());

  const corsRaw = configService.get('CORS_ORIGINS', { infer: true });
  const origins = corsRaw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origins,
    credentials: true,
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Employee Attendance & Leave Management System API')
    .setDescription('EMS Backend REST API (NestJS 12 + MySQL 8.0+)')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const documentFactory = () => {
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    document.paths['/docs-json'] = {
      get: {
        tags: ['OpenAPI'],
        summary: 'OpenAPI JSON specification',
        responses: {
          '200': { description: 'The OpenAPI specification document' },
        },
      },
    };
    return document;
  };

  SwaggerModule.setup('docs', app, documentFactory);
}
