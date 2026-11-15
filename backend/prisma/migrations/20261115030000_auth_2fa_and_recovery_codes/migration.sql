-- ==============================================================================
-- Migration: 20261115030000_auth_2fa_and_recovery_codes
-- Description:
-- 1. Updates users table with two_factor_temp_secret and two_factor_last_step (replay protection).
-- 2. Creates two_factor_recovery_codes table with composite isolation FKs.
-- 3. Enables & forces RLS on two_factor_recovery_codes with isolation policy.
-- 4. Revokes PUBLIC access and grants explicit DML privileges to app_runtime and app_jobs.
-- ==============================================================================

-- 1. Update Users Table for 2FA temp secret & replay step
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "two_factor_temp_secret" VARCHAR(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "two_factor_last_step" BIGINT;

-- 2. Create Two-Factor Single-Use Recovery Codes Table
CREATE TABLE IF NOT EXISTS "two_factor_recovery_codes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "code_hash" VARCHAR(64) NOT NULL,
  "used_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "two_factor_recovery_codes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "two_factor_recovery_codes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "two_factor_recovery_codes_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "two_factor_recovery_codes_tenant_id_user_id_code_hash_key" UNIQUE ("tenant_id", "user_id", "code_hash"),
  CONSTRAINT "two_factor_recovery_codes_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "two_factor_recovery_codes_tenant_id_idx" ON "two_factor_recovery_codes"("tenant_id");
CREATE INDEX IF NOT EXISTS "two_factor_recovery_codes_tenant_id_user_id_idx" ON "two_factor_recovery_codes"("tenant_id", "user_id");

-- 3. Row-Level Security
ALTER TABLE "two_factor_recovery_codes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "two_factor_recovery_codes" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "two_factor_recovery_codes_tenant_isolation_policy" ON "two_factor_recovery_codes";
CREATE POLICY "two_factor_recovery_codes_tenant_isolation_policy" ON "two_factor_recovery_codes"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 4. Privileges and Grants
REVOKE ALL ON "two_factor_recovery_codes" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "two_factor_recovery_codes" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "two_factor_recovery_codes" FROM authenticated;
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON "two_factor_recovery_codes" TO app_runtime, app_jobs;

