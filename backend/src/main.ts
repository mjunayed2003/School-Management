import express from 'express';
import cookieParser from 'cookie-parser';
import { RequestMethod } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ConfigService } from './core/config/config.service.js';
import { GlobalExceptionsFilter } from './core/errors/global-exception.filter.js';
import {
  httpLoggerMiddleware,
  requestIdHeaderMiddleware,
} from './core/logging/logging.middleware.js';
import { NestPinoLogger } from './core/logging/nest-pino.adapter.js';
import { configureAppSecurity } from './core/security/security.config.js';
import { createGlobalValidationPipe } from './core/validation/validation.pipe.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });

  const config = app.get(ConfigService);
  const logger = app.get(NestPinoLogger);

  // 1. Logger & Request ID
  app.useLogger(logger);
  app.use(requestIdHeaderMiddleware);
  app.use(httpLoggerMiddleware);

  // 2. Security (Helmet, CSP, HSTS, CORS, Trust Proxy)
  configureAppSecurity(app, config);

  // 3. Cookie parser & body parser size limits
  app.use(cookieParser());
  const bodyLimit = config.get('bodyLimit');
  // Allow larger JSON payloads specifically for validated Base64 file/image upload routes
  // (individual file sizes, magic bytes, and compression are strictly enforced by StorageService / module services).
  const uploadJsonParser25mb = express.json({ limit: '25mb' });
  const uploadJsonParser15mb = express.json({ limit: '15mb' });
  app.use('/api/v1/admissions/public/apply', uploadJsonParser25mb);
  app.use('/api/v1/branding/upload', uploadJsonParser15mb);
  app.use('/api/v1/kg/media/upload', uploadJsonParser15mb);
  app.use('/api/v1/data-import/upload', uploadJsonParser15mb);
  app.use('/api/v1/recruitment/public/apply', uploadJsonParser15mb);
  app.use('/api/v1/hr', uploadJsonParser15mb);
  app.use('/api/v1/lms', uploadJsonParser15mb);
  app.use('/api/v1/notices', uploadJsonParser15mb);
  app.use('/api/v1/complaints', uploadJsonParser15mb);
  app.use('/api/v1/messaging', uploadJsonParser15mb);
  app.use('/api/v1/accounting', uploadJsonParser15mb);
  app.use('/api/v1/assets', uploadJsonParser15mb);
  app.use('/api/v1/visitors', uploadJsonParser15mb);
  app.use('/api/v1/notifications/wallet/topup-requests', uploadJsonParser15mb);
  // ZKTeco ADMS / iClock hardware sends plain-text tab-separated ATTLOG and command ACKs
  app.use('/iclock', express.text({ type: () => true, limit: '1mb' }));
  const captureRawBody = (req: express.Request, _res: express.Response, buf: Buffer): void => {
    if (buf && buf.length > 0) {
      (req as express.Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
    }
  };
  app.use(express.json({ limit: bodyLimit, verify: captureRawBody }));
  app.use(express.urlencoded({ extended: true, limit: bodyLimit }));

  // 4. Global Validation Pipe & Exception Filter
  app.useGlobalPipes(createGlobalValidationPipe());
  app.useGlobalFilters(new GlobalExceptionsFilter());

  // 5. Global API Prefix & Root Handlers
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/favicon.ico', (_req: express.Request, res: express.Response) =>
    res.status(204).end(),
  );
  httpAdapter.get('/', (_req: express.Request, res: express.Response) => res.redirect('/api/v1'));
  app.setGlobalPrefix('api/v1', {
    exclude: [
      { path: 'iclock/cdata', method: RequestMethod.ALL },
      { path: 'iclock/getrequest', method: RequestMethod.ALL },
      { path: 'iclock/devicecmd', method: RequestMethod.ALL },
      { path: 'iclock/ping', method: RequestMethod.ALL },
    ],
  });

  // 6. Handle background socket disconnects gracefully without unhandled crashes
  process.on('uncaughtException', (err: Error) => {
    if (
      err.message?.includes('ECONNRESET') ||
      err.message?.includes('EAI_AGAIN') ||
      err.message?.includes('ETIMEDOUT')
    ) {
      logger.warn(`Network connection reset safely caught: ${err.message}`, 'System');
      return;
    }
    logger.error(`Uncaught exception: ${err.stack ?? err.message}`, 'System');
    process.exit(1);
  });

  const port = config.get('port');
  await app.listen(port);
  logger.log(
    `Smart Campus Backend listening on http://localhost:${port}/api/v1 in [${config.get('nodeEnv')}] mode`,
    'SmartCampus',
  );
}

void bootstrap();
