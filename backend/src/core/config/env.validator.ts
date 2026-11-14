import { URL } from 'node:url';

/**
 * Environment configuration and startup safety validation.
 *
 * Implements non-negotiable security requirements:
 * 1. Rejects Supabase anon / service_role keys to enforce explicit database role usage.
 * 2. In non-production environments, verifies database hosts against ALLOWED_DEV_DB_HOST
 *    to prevent accidental mutation of staging or production databases.
 */

export interface ValidatedConfig {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  directUrl?: string;
  redisUrl?: string;
  allowedDevDbHosts: string[];
}

const FORBIDDEN_KEY_NAMES = [
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_KEY',
  'ANON_KEY',
  'SERVICE_ROLE_KEY',
] as const;

export function extractHostnameFromDbUrl(dbUrl: string): string {
  try {
    const parsed = new URL(dbUrl);
    return parsed.hostname.toLowerCase();
  } catch {
    // If URL parsing fails, extract host from regex (e.g. postgresql://user:pass@host:port/db)
    const match = /@([^:/]+)/.exec(dbUrl);
    if (match?.[1]) {
      return match[1].toLowerCase();
    }
    throw new Error('Invalid DATABASE_URL format. Unable to extract hostname.');
  }
}

export function validateStartupConfig(env: NodeJS.ProcessEnv = process.env): ValidatedConfig {
  // 1. Enforce No Supabase Anon / Service Role Keys
  for (const forbiddenKey of FORBIDDEN_KEY_NAMES) {
    if (env[forbiddenKey] && env[forbiddenKey]?.trim() !== '') {
      throw new Error(
        `FATAL SECURITY VIOLATION: Forbidden environment variable '${forbiddenKey}' detected. ` +
          'The application must connect using dedicated database roles (e.g. app_runtime) and direct migrations. ' +
          'Supabase data API keys must never be exposed or configured in the application.',
      );
    }
  }

  const nodeEnv = env.NODE_ENV ?? 'development';
  const port = parseInt(env.PORT ?? '4000', 10);
  const databaseUrl = env.DATABASE_URL ?? '';
  const directUrl = env.DIRECT_URL;
  const redisUrl = env.REDIS_URL;

  const rawAllowedDevHosts = env.ALLOWED_DEV_DB_HOST ?? '127.0.0.1,localhost';
  const allowedDevDbHosts = rawAllowedDevHosts
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter((h) => h.length > 0);

  // 2. Startup Host Safety Guard (Development / Test)
  if (nodeEnv !== 'production' && databaseUrl) {
    const dbHost = extractHostnameFromDbUrl(databaseUrl);
    const isAllowed = allowedDevDbHosts.some(
      (allowed) => dbHost === allowed || dbHost.endsWith(`.${allowed}`),
    );

    if (!isAllowed) {
      throw new Error(
        `SAFETY GUARD VIOLATION: Database host '${dbHost}' is not in ALLOWED_DEV_DB_HOST ` +
          `[${allowedDevDbHosts.join(', ')}]. Refusing startup in ${nodeEnv} to protect unauthorized databases.`,
      );
    }

    if (directUrl) {
      const directHost = extractHostnameFromDbUrl(directUrl);
      const isDirectAllowed = allowedDevDbHosts.some(
        (allowed) => directHost === allowed || directHost.endsWith(`.${allowed}`),
      );
      if (!isDirectAllowed) {
        throw new Error(
          `SAFETY GUARD VIOLATION: Direct database host '${directHost}' is not in ALLOWED_DEV_DB_HOST ` +
            `[${allowedDevDbHosts.join(', ')}]. Refusing startup in ${nodeEnv} to protect unauthorized databases.`,
        );
      }
    }
  }

  return {
    nodeEnv,
    port,
    databaseUrl,
    ...(directUrl ? { directUrl } : {}),
    ...(redisUrl ? { redisUrl } : {}),
    allowedDevDbHosts,
  };
}
