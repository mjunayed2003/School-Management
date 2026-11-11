import { NestFactory } from '@nestjs/core';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { AppModule, ObserveInstrument } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.enableCors();
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`🚀 School Management SaaS API running on http://localhost:${port}`);
}

await bootstrap();
