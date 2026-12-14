import crypto from 'node:crypto';
import { z } from 'zod';
import { Secret, wrapSecret } from './secret.js';

const FORBIDDEN_SUPABASE_KEYS = [
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_KEY',
  'ANON_KEY',
  'SERVICE_ROLE_KEY',
] as const;

const REAL_PROVIDER_KEYS = [
  'SENDGRID_API_KEY',
  'TWILIO_AUTH_TOKEN',
  'BKASH_APP_SECRET',
  'SSLCOMMERZ_STORE_PASS',
  'NAGAD_PRIVATE_KEY',
  'BD_SMS_API_KEY',
  'BD_SMS_API_SECRET',
  'SMTP_PASS',
] as const;

const rawEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1000).max(65535).default(4000),
    DATABASE_URL: z
      .string()
      .optional()
      .refine((url) => !url || url.startsWith('postgresql://') || url.startsWith('postgres://'), {
        message: 'DATABASE_URL must be a valid PostgreSQL connection string',
      }),
    DIRECT_URL: z
      .string()
      .optional()
      .refine((url) => !url || url.startsWith('postgresql://') || url.startsWith('postgres://'), {
        message: 'DIRECT_URL must be a valid PostgreSQL connection string',
      }),
    ALLOWED_DEV_DB_HOST: z.string().default('127.0.0.1,localhost'),
    REDIS_URL: z
      .string()
      .default('redis://127.0.0.1:6379')
      .refine((url) => url.startsWith('redis://') || url.startsWith('rediss://'), {
        message: 'REDIS_URL must start with redis:// or rediss://',
      }),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters long'),
    JWT_ACCESS_EXPIRY: z.string().default('15m'),
    JWT_REFRESH_EXPIRY: z.string().default('7d'),
    ENCRYPTION_KEY: z
      .string()
      .length(64, 'ENCRYPTION_KEY must be a 64-character hex string (32 bytes) for AES-256-GCM')
      .optional(),
    ENCRYPTION_KEYS: z.string().optional(),
    ENCRYPTION_CURRENT_KEY_VERSION: z.string().default('v1'),
    BLIND_INDEX_KEY: z
      .string()
      .min(32, 'BLIND_INDEX_KEY must be at least 32 characters long')
      .optional(),
    CORS_ORIGINS: z.string().default('http://localhost:3000,http://127.0.0.1:3000'),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(1),
    BODY_LIMIT: z.string().default('100kb'),
    RATE_LIMIT_TTL_MS: z.coerce.number().int().min(1000).default(60000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
    RATE_LIMIT_SENSITIVE_MAX: z.coerce.number().int().min(1).default(10),
    PLATFORM_ALLOWED_IPS: z.string().optional().default(''),
    PLATFORM_FRONTEND_ORIGIN: z.string().optional().default(''),
    PLATFORM_DOMAIN: z.string().trim().min(1).optional().default('education.softdhara.com'),
    TENANT_BASE_DOMAIN: z.string().trim().min(1).optional().default('softdhara.com'),
    ALLOWED_BASE_DOMAINS: z.string().optional().default(''),
    SMS_PROVIDER: z.enum(['fake', 'bd_masking', 'bd_non_masking']).default('fake'),
    BD_SMS_API_KEY: z.string().optional(),
    BD_SMS_API_SECRET: z.string().optional(),
    BD_SMS_SENDER_ID: z.string().optional().default('SCHL_MGMT'),
    BD_SMS_ENDPOINT_URL: z.string().optional().default('https://api.sms-gateway-bd.com/send'),
    BD_SMS_WEBHOOK_SECRET: z
      .string()
      .optional()
      .default('webhook-secret-placeholder-key-min32char'),
    EMAIL_PROVIDER: z.enum(['fake', 'smtp']).default('fake'),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().optional().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().optional().default('Smart Campus <noreply@softdhara.com>'),
    SMS_MASKING_RATE_POISHA: z.coerce.number().int().min(1).default(50),
    SMS_NON_MASKING_RATE_POISHA: z.coerce.number().int().min(1).default(25),
    ATTENDANCE_QR_SECRET: z
      .string()
      .min(16)
      .default('dev_attendance_qr_token_hmac_secret_32bytes_min!'),
    STORAGE_PROVIDER: z.enum(['local', 'r2']).default('local'),
    R2_ENDPOINT: z.string().url().optional(),
    R2_BUCKET: z.string().min(1).optional(),
    R2_ACCESS_KEY_ID: z.string().min(1).optional(),
    R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    R2_PUBLIC_URL: z.string().url().optional(),
    STORAGE_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(300),
    VAPID_PUBLIC_KEY: z.string().min(16).optional(),
    VAPID_PRIVATE_KEY: z.string().min(16).optional(),
    VAPID_SUBJECT: z.string().default('mailto:admin@softdhara.com'),
  })
  .superRefine((data, ctx) => {
    if (!data.DATABASE_URL && !data.DIRECT_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Either DATABASE_URL or DIRECT_URL is required',
        path: ['DATABASE_URL'],
      });
    }
    if (!data.ENCRYPTION_KEY && !data.ENCRYPTION_KEYS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Either ENCRYPTION_KEY or ENCRYPTION_KEYS must be configured',
        path: ['ENCRYPTION_KEY'],
      });
    }
    if (data.NODE_ENV === 'production' && !data.BLIND_INDEX_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'BLIND_INDEX_KEY is strictly required in production environment',
        path: ['BLIND_INDEX_KEY'],
      });
    }
  });

export interface AppConfig {
  nodeEnv: 'development' | 'production' | 'test';
  isProduction: boolean;
  isDevelopment: boolean;
  isTest: boolean;
  port: number;
  databaseUrl: Secret<string>;
  directUrl?: Secret<string>;
  allowedDevDbHosts: string[];
  redisUrl: Secret<string>;
  jwtAccessSecret: Secret<string>;
  jwtRefreshSecret: Secret<string>;
  jwtAccessExpiry: string;
  jwtRefreshExpiry: string;
  encryptionKey: Secret<string>;
  encryptionKeys: Secret<Record<string, string>>;
  encryptionCurrentVersion: string;
  blindIndexKey: Secret<string>;
  corsOrigins: string[];
  trustProxyHops: number;
  bodyLimit: string;
  rateLimitTtlMs: number;
  rateLimitMax: number;
  rateLimitSensitiveMax: number;
  platformAllowedIps: string[];
  platformFrontendOrigin: string;
  platformDomain: string;
  tenantBaseDomain: string;
  allowedBaseDomains: string[];
  smsProvider: 'fake' | 'bd_masking' | 'bd_non_masking';
  bdSmsApiKey?: Secret<string>;
  bdSmsApiSecret?: Secret<string>;
  bdSmsSenderId: string;
  bdSmsEndpointUrl: string;
  bdSmsWebhookSecret: Secret<string>;
  emailProvider: 'fake' | 'smtp';
  smtpHost?: string;
  smtpPort: number;
  smtpUser?: string;
  smtpPass?: Secret<string>;
  smtpFrom: string;
  smsMaskingRatePoisha: number;
  smsNonMaskingRatePoisha: number;
  attendanceQrSecret: Secret<string>;
  storageProvider: 'local' | 'r2';
  r2Endpoint?: string;
  r2Bucket?: string;
  r2AccessKeyId?: Secret<string>;
  r2SecretAccessKey?: Secret<string>;
  r2PublicUrl?: string;
  storageSignedUrlTtlSeconds: number;
  vapidPublicKey?: string;
  vapidPrivateKey?: Secret<string>;
  vapidSubject: string;
}

export function validateEnvironment(env: NodeJS.ProcessEnv = process.env): AppConfig {
  // 1. Supabase Prohibited Key Check
  for (const forbiddenKey of FORBIDDEN_SUPABASE_KEYS) {
    if (env[forbiddenKey] && env[forbiddenKey]?.trim() !== '') {
      throw new Error(
        `FATAL CONFIGURATION ERROR: Forbidden key '${forbiddenKey}' detected in environment. ` +
          'The platform must never use Supabase data API keys. Database connections must use explicit ' +
          'database roles (e.g. app_runtime).',
      );
    }
  }

  // 2. Real Provider Check in Development
  const nodeEnv = env.NODE_ENV ?? 'development';
  const allowDevSmtp = env.ALLOW_DEV_SMTP === 'true';
  if (nodeEnv === 'development') {
    for (const providerKey of REAL_PROVIDER_KEYS) {
      if (allowDevSmtp && providerKey === 'SMTP_PASS') {
        continue;
      }
      if (env[providerKey] && env[providerKey]?.trim() !== '') {
        throw new Error(
          `FATAL CONFIGURATION ERROR: Real provider credential '${providerKey}' is configured in development mode. ` +
            'The application must refuse to run with real external provider credentials in development. ' +
            'Use fake console-logging providers.',
        );
      }
    }
  }

  // 3. Schema Parsing with Zod
  const parseResult = rawEnvSchema.safeParse(env);
  if (!parseResult.success) {
    const errorDetails = parseResult.error.issues
      .map((issue) => ` - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `FATAL CONFIGURATION ERROR: Invalid environment configuration:\n${errorDetails}`,
    );
  }

  const raw = parseResult.data;

  // 4. Allowed Dev Database Host Check
  const allowedDevDbHosts = raw.ALLOWED_DEV_DB_HOST.split(',')
    .map((h) => h.trim().toLowerCase())
    .filter((h) => h.length > 0);

  if (raw.NODE_ENV !== 'production') {
    const parseHost = (connStr: string): string => {
      try {
        const u = new URL(connStr);
        return u.hostname.toLowerCase();
      } catch {
        const match = /@([^:/]+)/.exec(connStr);
        return match?.[1]?.toLowerCase() ?? '';
      }
    };

    const effectiveDbUrl = raw.DATABASE_URL || raw.DIRECT_URL!;
    const dbHost = parseHost(effectiveDbUrl);
    const isAllowed = allowedDevDbHosts.some(
      (allowed) => dbHost === allowed || dbHost.endsWith(`.${allowed}`),
    );
    if (!isAllowed) {
      throw new Error(
        `SAFETY GUARD VIOLATION: Database host '${dbHost}' is not in ALLOWED_DEV_DB_HOST [${allowedDevDbHosts.join(', ')}]. ` +
          `Refusing startup in ${raw.NODE_ENV} to protect unauthorized databases.`,
      );
    }
  }

  const corsOrigins = raw.CORS_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  // 5. Parse Encryption Keys and Blind Index Key
  const encryptionKeys: Record<string, string> = {};
  if (raw.ENCRYPTION_KEYS) {
    const pairs = raw.ENCRYPTION_KEYS.split(',')
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    for (const pair of pairs) {
      const colonIdx = pair.indexOf(':');
      if (colonIdx === -1) {
        throw new Error(
          `FATAL CONFIGURATION ERROR: Invalid ENCRYPTION_KEYS entry '${pair}'. Format must be version:key.`,
        );
      }
      const version = pair.slice(0, colonIdx).trim();
      const keyVal = pair.slice(colonIdx + 1).trim();
      if (!/^[a-zA-Z0-9_-]+$/.test(version)) {
        throw new Error(
          `FATAL CONFIGURATION ERROR: Invalid key version '${version}' in ENCRYPTION_KEYS.`,
        );
      }
      let keyBuf: Buffer;
      if (/^[0-9a-fA-F]{64}$/.test(keyVal)) {
        keyBuf = Buffer.from(keyVal, 'hex');
      } else {
        keyBuf = Buffer.from(keyVal, 'base64');
      }
      if (keyBuf.length !== 32) {
        throw new Error(
          `FATAL CONFIGURATION ERROR: Encryption key for version '${version}' must decode to exactly 32 bytes (64 hex or 44 base64 chars).`,
        );
      }
      encryptionKeys[version] = keyVal;
    }
  }

  if (raw.ENCRYPTION_KEY) {
    if (!encryptionKeys['v1']) {
      encryptionKeys['v1'] = raw.ENCRYPTION_KEY;
    }
  }

  const currentVersion = raw.ENCRYPTION_CURRENT_KEY_VERSION;
  if (!encryptionKeys[currentVersion]) {
    throw new Error(
      `FATAL CONFIGURATION ERROR: ENCRYPTION_CURRENT_KEY_VERSION '${currentVersion}' is not defined in configured encryption keys.`,
    );
  }

  const activeKey = encryptionKeys[currentVersion]!;

  const blindIndexKey = raw.BLIND_INDEX_KEY
    ? raw.BLIND_INDEX_KEY
    : crypto
        .createHmac('sha256', raw.JWT_ACCESS_SECRET)
        .update('smart-campus-blind-index-key-salt')
        .digest('hex');

  return {
    nodeEnv: raw.NODE_ENV,
    isProduction: raw.NODE_ENV === 'production',
    isDevelopment: raw.NODE_ENV === 'development',
    isTest: raw.NODE_ENV === 'test',
    port: raw.PORT,
    databaseUrl: wrapSecret(raw.DATABASE_URL || raw.DIRECT_URL!),
    ...(raw.DIRECT_URL ? { directUrl: wrapSecret(raw.DIRECT_URL) } : {}),
    allowedDevDbHosts,
    redisUrl: wrapSecret(raw.REDIS_URL),
    jwtAccessSecret: wrapSecret(raw.JWT_ACCESS_SECRET),
    jwtRefreshSecret: wrapSecret(raw.JWT_REFRESH_SECRET),
    jwtAccessExpiry: raw.JWT_ACCESS_EXPIRY,
    jwtRefreshExpiry: raw.JWT_REFRESH_EXPIRY,
    encryptionKey: wrapSecret(activeKey),
    encryptionKeys: wrapSecret(encryptionKeys),
    encryptionCurrentVersion: currentVersion,
    blindIndexKey: wrapSecret(blindIndexKey),
    corsOrigins,
    trustProxyHops: raw.TRUST_PROXY_HOPS,
    bodyLimit: raw.BODY_LIMIT,
    rateLimitTtlMs: raw.RATE_LIMIT_TTL_MS,
    rateLimitMax: raw.RATE_LIMIT_MAX,
    rateLimitSensitiveMax: raw.RATE_LIMIT_SENSITIVE_MAX,
    platformAllowedIps: (raw.PLATFORM_ALLOWED_IPS ?? '')
      .split(',')
      .map((ip) => ip.trim())
      .filter((ip) => ip.length > 0),
    platformFrontendOrigin: (raw.PLATFORM_FRONTEND_ORIGIN ?? '').trim(),
    platformDomain: (raw.PLATFORM_DOMAIN ?? 'education.softdhara.com').toLowerCase().trim(),
    tenantBaseDomain: (raw.TENANT_BASE_DOMAIN ?? 'softdhara.com').toLowerCase().trim(),
    allowedBaseDomains: Array.from(
      new Set([
        (raw.TENANT_BASE_DOMAIN ?? 'softdhara.com').toLowerCase().trim(),
        ...(raw.ALLOWED_BASE_DOMAINS ?? '')
          .split(',')
          .map((d) => d.trim().toLowerCase())
          .filter((d) => d.length > 0),
        'localhost',
        '127.0.0.1',
      ]),
    ),
    smsProvider: raw.SMS_PROVIDER,
    ...(raw.BD_SMS_API_KEY ? { bdSmsApiKey: wrapSecret(raw.BD_SMS_API_KEY) } : {}),
    ...(raw.BD_SMS_API_SECRET ? { bdSmsApiSecret: wrapSecret(raw.BD_SMS_API_SECRET) } : {}),
    bdSmsSenderId: raw.BD_SMS_SENDER_ID ?? 'SCHL_MGMT',
    bdSmsEndpointUrl: raw.BD_SMS_ENDPOINT_URL ?? 'https://api.sms-gateway-bd.com/send',
    bdSmsWebhookSecret: wrapSecret(
      raw.BD_SMS_WEBHOOK_SECRET ?? 'webhook-secret-placeholder-key-min32char',
    ),
    attendanceQrSecret: wrapSecret(raw.ATTENDANCE_QR_SECRET),
    emailProvider: raw.EMAIL_PROVIDER,
    ...(raw.SMTP_HOST ? { smtpHost: raw.SMTP_HOST } : {}),
    smtpPort: raw.SMTP_PORT ?? 587,
    ...(raw.SMTP_USER ? { smtpUser: raw.SMTP_USER } : {}),
    ...(raw.SMTP_PASS ? { smtpPass: wrapSecret(raw.SMTP_PASS) } : {}),
    smtpFrom: raw.SMTP_FROM ?? 'Smart Campus <noreply@softdhara.com>',
    smsMaskingRatePoisha: raw.SMS_MASKING_RATE_POISHA,
    smsNonMaskingRatePoisha: raw.SMS_NON_MASKING_RATE_POISHA,
    storageProvider:
      raw.STORAGE_PROVIDER === 'r2' ||
      Boolean(raw.R2_ENDPOINT && raw.R2_BUCKET && raw.R2_ACCESS_KEY_ID && raw.R2_SECRET_ACCESS_KEY)
        ? 'r2'
        : 'local',
    ...(raw.R2_ENDPOINT ? { r2Endpoint: raw.R2_ENDPOINT.replace(/\/+$/, '') } : {}),
    ...(raw.R2_BUCKET ? { r2Bucket: raw.R2_BUCKET } : {}),
    ...(raw.R2_ACCESS_KEY_ID ? { r2AccessKeyId: wrapSecret(raw.R2_ACCESS_KEY_ID) } : {}),
    ...(raw.R2_SECRET_ACCESS_KEY
      ? { r2SecretAccessKey: wrapSecret(raw.R2_SECRET_ACCESS_KEY) }
      : {}),
    ...(raw.R2_PUBLIC_URL ? { r2PublicUrl: raw.R2_PUBLIC_URL.replace(/\/+$/, '') } : {}),
    storageSignedUrlTtlSeconds: raw.STORAGE_SIGNED_URL_TTL_SECONDS,
    ...(raw.VAPID_PUBLIC_KEY ? { vapidPublicKey: raw.VAPID_PUBLIC_KEY } : {}),
    ...(raw.VAPID_PRIVATE_KEY ? { vapidPrivateKey: wrapSecret(raw.VAPID_PRIVATE_KEY) } : {}),
    vapidSubject: raw.VAPID_SUBJECT ?? 'mailto:admin@softdhara.com',
  };
}
