import { describe, expect, it } from 'vitest';
import { extractHostnameFromDbUrl, validateStartupConfig } from './env.validator.js';

describe('Environment & Startup Safety Validation', () => {
  const baseValidEnv: NodeJS.ProcessEnv = {
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://app_runtime:pass@127.0.0.1:5432/postgres',
    ALLOWED_DEV_DB_HOST: '127.0.0.1',
    REDIS_URL: 'redis://127.0.0.1:6379',
    JWT_ACCESS_SECRET: 'a_very_long_test_secret_for_access_token_min_32',
    JWT_REFRESH_SECRET: 'a_very_long_test_secret_for_refresh_token_min_32',
    ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  };

  it('successfully extracts hostname from database URL', () => {
    const url =
      'postgresql://app_runtime:pass@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require';
    expect(extractHostnameFromDbUrl(url)).toBe('aws-0-ap-southeast-1.pooler.supabase.com');
  });

  it('rejects startup if Supabase anon key is present', () => {
    const mockEnv: NodeJS.ProcessEnv = {
      ...baseValidEnv,
      SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy',
    };

    expect(() => validateStartupConfig(mockEnv)).toThrowError(
      /Forbidden key 'SUPABASE_ANON_KEY' detected/,
    );
  });

  it('rejects startup if Supabase service_role key is present', () => {
    const mockEnv: NodeJS.ProcessEnv = {
      ...baseValidEnv,
      SUPABASE_SERVICE_ROLE_KEY: 'secret_service_key',
    };

    expect(() => validateStartupConfig(mockEnv)).toThrowError(
      /Forbidden key 'SUPABASE_SERVICE_ROLE_KEY' detected/,
    );
  });

  it('rejects startup in development if database host is not allowed in ALLOWED_DEV_DB_HOST', () => {
    const mockEnv: NodeJS.ProcessEnv = {
      ...baseValidEnv,
      DATABASE_URL: 'postgresql://app_runtime:pass@production-db.internal:5432/postgres',
      ALLOWED_DEV_DB_HOST: '127.0.0.1,aws-0-ap-southeast-1.pooler.supabase.com',
    };

    expect(() => validateStartupConfig(mockEnv)).toThrowError(
      /SAFETY GUARD VIOLATION: Database host 'production-db.internal' is not in ALLOWED_DEV_DB_HOST/,
    );
  });

  it('allows startup when database host is in ALLOWED_DEV_DB_HOST', () => {
    const mockEnv: NodeJS.ProcessEnv = {
      ...baseValidEnv,
      DATABASE_URL:
        'postgresql://app_runtime:pass@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
      DIRECT_URL: 'postgresql://postgres:pass@db.example.supabase.co:5432/postgres',
      ALLOWED_DEV_DB_HOST: 'aws-0-ap-southeast-1.pooler.supabase.com,db.example.supabase.co',
    };

    const config = validateStartupConfig(mockEnv);
    expect(config.nodeEnv).toBe('development');
    expect(config.databaseUrl).toBe(mockEnv.DATABASE_URL);
  });

  it('allows startup when DATABASE_URL is omitted but DIRECT_URL is provided as fallback', () => {
    const mockEnv: NodeJS.ProcessEnv = {
      ...baseValidEnv,
      DATABASE_URL: undefined,
      DIRECT_URL: 'postgresql://postgres:pass@127.0.0.1:5432/postgres',
    };

    const config = validateStartupConfig(mockEnv);
    expect(config.nodeEnv).toBe('development');
    expect(config.databaseUrl).toBe(mockEnv.DIRECT_URL);
  });
});
