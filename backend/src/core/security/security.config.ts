import type { INestApplication } from '@nestjs/common';
import * as helmetModule from 'helmet';
import type { ConfigService } from '../config/config.service.js';

export function configureAppSecurity(app: INestApplication, config: ConfigService): void {
  // 1. Safe Trust Proxy setup: trust specified hop count (prevents X-Forwarded-For spoofing)
  const expressApp = app.getHttpAdapter().getInstance();
  const trustHops = config.get('trustProxyHops');
  expressApp.set('trust proxy', trustHops);

  // 2. Helmet with strict CSP & HSTS
  type HelmetMiddlewareFactory = (options?: Record<string, unknown>) => unknown;
  const helmetFn: HelmetMiddlewareFactory =
    (helmetModule as unknown as { default?: HelmetMiddlewareFactory }).default ??
    (helmetModule as unknown as HelmetMiddlewareFactory);
  app.use(
    helmetFn({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      frameguard: { action: 'deny' },
      hidePoweredBy: true,
      noSniff: true,
      xssFilter: true,
    }),
  );

  // 3. Strict CORS Allowlist
  const corsOrigins = config.get('corsOrigins');
  const isDev = config.get('isDevelopment');
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) {
        return callback(null, true);
      }
      if (corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      // In development mode, permit any subdomain on localhost:3000
      if (isDev && /^http:\/\/[a-z0-9-]+\.localhost:3000$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin '${origin}' not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-Id',
      'Accept',
      'X-Requested-With',
      'X-CSRF-Token',
    ],
    exposedHeaders: [
      'X-Request-Id',
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
    ],
  });
}
