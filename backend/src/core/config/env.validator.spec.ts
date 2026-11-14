import { describe, expect, it } from 'vitest';
import { extractHostnameFromDbUrl, validateStartupConfig } from './env.validator.js';

describe('Environment & Startup Safety Validation', () => {
  it('successfully extracts hostname from database URL', () => {
    const url =
      'postgresql://app_runtime:pass@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require';
    expect(extractHostnameFromDbUrl(url)).toBe('aws-0-ap-southeast-1.pooler.supabase.com');
  });

  it('rejects startup if Supabase anon key is present', () => {
    const mockEnv: NodeJS.ProcessEnv = {
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://app_runtime:pass@127.0.0.1:5432/postgres',
      SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy',
      ALLOWED_DEV_DB_HOST: '127.0.0.1',
    };

    expect(() => validateStartupConfig(mockEnv)).toThrowError(
      /Forbidden environment variable 'SUPABASE_ANON_KEY' detected/,
    );
  });

  it('rejects startup if Supabase service_role key is present', () => {
    const mockEnv: NodeJS.ProcessEnv = {
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://app_runtime:pass@127.0.0.1:5432/postgres',
      SUPABASE_SERVICE_ROLE_KEY: 'secret_service_key',
      ALLOWED_DEV_DB_HOST: '127.0.0.1',
    };

    expect(() => validateStartupConfig(mockEnv)).toThrowError(
      /Forbidden environment variable 'SUPABASE_SERVICE_ROLE_KEY' detected/,
    );
  });

  it('rejects startup in development if database host is not allowed in ALLOWED_DEV_DB_HOST', () => {
    const mockEnv: NodeJS.ProcessEnv = {
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://app_runtime:pass@production-db.internal:5432/postgres',
      ALLOWED_DEV_DB_HOST: '127.0.0.1,aws-0-ap-southeast-1.pooler.supabase.com',
    };

    expect(() => validateStartupConfig(mockEnv)).toThrowError(
      /SAFETY GUARD VIOLATION: Database host 'production-db.internal' is not in ALLOWED_DEV_DB_HOST/,
    );
  });

  it('allows startup when database host is in ALLOWED_DEV_DB_HOST', () => {
    const mockEnv: NodeJS.ProcessEnv = {
      NODE_ENV: 'development',
      DATABASE_URL:
        'postgresql://app_runtime:pass@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
      DIRECT_URL: 'postgresql://postgres:pass@db.example.supabase.co:5432/postgres',
      ALLOWED_DEV_DB_HOST: 'aws-0-ap-southeast-1.pooler.supabase.com,db.example.supabase.co',
    };

    const config = validateStartupConfig(mockEnv);
    expect(config.nodeEnv).toBe('development');
    expect(config.databaseUrl).toBe(mockEnv.DATABASE_URL);
  });
});
