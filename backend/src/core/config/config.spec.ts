import { describe, expect, it } from 'vitest';
import { validateEnvironment } from './env.schema.js';
import { wrapSecret } from './secret.js';

describe('Core Foundation - Config Module', () => {
  const baseValidEnv: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    PORT: '4000',
    DATABASE_URL: 'postgresql://app_runtime:secret@127.0.0.1:5432/test_db',
    ALLOWED_DEV_DB_HOST: '127.0.0.1,localhost',
    REDIS_URL: 'redis://127.0.0.1:6379',
    JWT_ACCESS_SECRET: 'a_very_long_test_secret_for_access_token_min_32',
    JWT_REFRESH_SECRET: 'a_very_long_test_secret_for_refresh_token_min_32',
    ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    CORS_ORIGINS: 'http://localhost:3000',
  };

  it('successfully loads and validates valid environment', () => {
    const config = validateEnvironment(baseValidEnv);
    expect(config.nodeEnv).toBe('test');
    expect(config.port).toBe(4000);
    expect(config.corsOrigins).toEqual(['http://localhost:3000']);
  });

  it('wraps sensitive fields in Secret object printing [REDACTED]', () => {
    const secret = wrapSecret('super_secret_db_password_123');
    expect(secret.unwrap()).toBe('super_secret_db_password_123');
    expect(secret.toString()).toBe('[REDACTED]');
    expect(secret.toJSON()).toBe('[REDACTED]');
    expect(String(secret)).toBe('[REDACTED]');
    expect(`${secret}`).toBe('[REDACTED]');
  });

  it('fails startup if invalid database URL protocol is provided', () => {
    const invalidEnv = { ...baseValidEnv, DATABASE_URL: 'mysql://user:pass@127.0.0.1:3306/db' };
    expect(() => validateEnvironment(invalidEnv)).toThrowError(
      /DATABASE_URL must be a valid PostgreSQL connection string/,
    );
  });

  it('fails startup if JWT secrets are shorter than 32 characters', () => {
    const shortJwtEnv = { ...baseValidEnv, JWT_ACCESS_SECRET: 'short_key' };
    expect(() => validateEnvironment(shortJwtEnv)).toThrowError(
      /JWT_ACCESS_SECRET must be at least 32 characters long/,
    );
  });

  it('fails startup if ENCRYPTION_KEY is not a 64-character hex key', () => {
    const badKeyEnv = { ...baseValidEnv, ENCRYPTION_KEY: 'not_64_hex_chars' };
    expect(() => validateEnvironment(badKeyEnv)).toThrowError(
      /ENCRYPTION_KEY must be a 64-character hex string/,
    );
  });

  it('fails startup if Supabase service_role or anon keys are present in environment', () => {
    const supabaseEnv = { ...baseValidEnv, SUPABASE_SERVICE_ROLE_KEY: 'sb_service_key' };
    expect(() => validateEnvironment(supabaseEnv)).toThrowError(
      /Forbidden key 'SUPABASE_SERVICE_ROLE_KEY' detected in environment/,
    );

    const anonEnv = { ...baseValidEnv, SUPABASE_ANON_KEY: 'sb_anon_key' };
    expect(() => validateEnvironment(anonEnv)).toThrowError(
      /Forbidden key 'SUPABASE_ANON_KEY' detected in environment/,
    );
  });

  it('fails startup if real third-party provider credentials are used in development', () => {
    const devRealProviderEnv: NodeJS.ProcessEnv = {
      ...baseValidEnv,
      NODE_ENV: 'development',
      SENDGRID_API_KEY: 'SG.real_sendgrid_production_key_12345',
    };

    expect(() => validateEnvironment(devRealProviderEnv)).toThrowError(
      /Real provider credential 'SENDGRID_API_KEY' is configured in development mode/,
    );
  });

  it('fails startup in development if database host is not in ALLOWED_DEV_DB_HOST', () => {
    const rogueDbEnv: NodeJS.ProcessEnv = {
      ...baseValidEnv,
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://app_runtime:secret@production-cluster.internal:5432/campus_prod',
      ALLOWED_DEV_DB_HOST: '127.0.0.1,aws-0-ap-southeast-1.pooler.supabase.com',
    };

    expect(() => validateEnvironment(rogueDbEnv)).toThrowError(
      /SAFETY GUARD VIOLATION: Database host 'production-cluster.internal' is not in ALLOWED_DEV_DB_HOST/,
    );
  });
});
