import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors('*')
  app.useGlobalInterceptors();
  const port = process.env.PORT ?? 3000;
  const host = process.env.DB_HOST ?? "localhost";
  await app.listen(port);
  console.log(`🚀 Server running at: http://${host}:${port}`);
}
bootstrap();