import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { validateStartupConfig } from './core/config/env.validator.js';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');

  // Enforce startup security checks & host guard
  const config = validateStartupConfig(process.env);
  logger.log(`Starting application in [${config.nodeEnv}] environment...`);

  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api/v1');

  const corsOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim())
    : ['http://localhost:3000', 'http://127.0.0.1:3000'];

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  await app.listen(config.port);
  logger.log(`Smart Campus Backend listening on port ${config.port}`);
}

void bootstrap();
