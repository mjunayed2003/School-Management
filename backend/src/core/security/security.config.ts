import type { INestApplication } from '@nestjs/common';
import * as helmetModule from 'helmet';
import type { ConfigService } from '../config/config.service.js';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface CorsOriginPolicy {
  corsOrigins: string[];
  isDev: boolean;
  platformDomain?: string;
  tenantBaseDomain?: string;
}

/**
 * Strictly validates an HTTP Origin header against explicit allowlist origins,
 * the configured platform domain, and single-label HTTPS tenant subdomains.
 */
export function isAllowedCorsOrigin(origin: string, policy: CorsOriginPolicy): boolean {
  if (policy.corsOrigins.includes(origin)) {
    return true;
  }

  const normalizedPlatformDomain = policy.platformDomain?.trim().toLowerCase();
  if (normalizedPlatformDomain && origin === `https://${normalizedPlatformDomain}`) {
    return true;
  }

  const normalizedTenantBase = policy.tenantBaseDomain?.trim().toLowerCase();
  if (normalizedTenantBase) {
    // Allow strictly single-label DNS subdomains over HTTPS (e.g. https://junayed.softdhara.com)
    // eslint-disable-next-line security/detect-non-literal-regexp
    const tenantOriginRegex = new RegExp(
      `^https://[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.${escapeRegExp(normalizedTenantBase)}$`,
    );
    if (tenantOriginRegex.test(origin)) {
      return true;
    }
  }

  // In development mode, permit any subdomain on localhost:3000
  if (policy.isDev && /^http:\/\/[a-z0-9-]+\.localhost:3000$/.test(origin)) {
    return true;
  }

  return false;
}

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

  // 3. Strict CORS Allowlist (explicit origins + platform domain + HTTPS tenant subdomains)
  const corsPolicy: CorsOriginPolicy = {
    corsOrigins: config.get('corsOrigins'),
    isDev: config.get('isDevelopment'),
    platformDomain: config.get('platformDomain'),
    tenantBaseDomain: config.get('tenantBaseDomain'),
  };
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) {
        return callback(null, true);
      }
      if (isAllowedCorsOrigin(origin, corsPolicy)) {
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
      'Accept-Language',
      'X-Requested-With',
      'X-CSRF-Token',
      'X-Client-Type',
      'X-Tenant-Slug',
    ],
    exposedHeaders: [
      'X-Request-Id',
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
    ],
  });
}
