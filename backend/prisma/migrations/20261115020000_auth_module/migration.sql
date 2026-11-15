-- ==============================================================================
-- Migration: 20261115020000_auth_module
-- Description:
-- 1. Create tables for Auth module: invitations, refresh_tokens, password_reset_tokens, login_attempts.
-- 2. Enforce Row-Level Security (ENABLE & FORCE RLS) with tenant isolation policy.
-- 3. Composite unique keys (tenant_id, id) & composite FKs to prevent cross-tenant leaks.
-- 4. Revoke PUBLIC access and grant explicit DML privileges to app_runtime and app_jobs.
-- ==============================================================================

-- 1. Invitations Table (User creation by invitation only)
CREATE TABLE IF NOT EXISTS "invitations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "email" VARCHAR(255) NOT NULL,
  "role_id" UUID NOT NULL,
  "token_hash" VARCHAR(64) NOT NULL,
  "invited_by" UUID NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "accepted_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "invitations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "invitations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "invitations_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "invitations_tenant_id_token_hash_key" UNIQUE ("tenant_id", "token_hash"),
  CONSTRAINT "invitations_tenant_id_role_id_fkey" FOREIGN KEY ("tenant_id", "role_id") REFERENCES "roles"("tenant_id", "id") ON DELETE RESTRICT,
  CONSTRAINT "invitations_tenant_id_invited_by_fkey" FOREIGN KEY ("tenant_id", "invited_by") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS "invitations_tenant_id_idx" ON "invitations"("tenant_id");
CREATE INDEX IF NOT EXISTS "invitations_tenant_id_email_idx" ON "invitations"("tenant_id", "email");

-- 2. Rotating Refresh Tokens & Session Families Table
CREATE TABLE IF NOT EXISTS "refresh_tokens" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "family_id" UUID NOT NULL,
  "token_hash" VARCHAR(64) NOT NULL,
  "device_info" VARCHAR(255),
  "ip_address" VARCHAR(45),
  "is_revoked" BOOLEAN NOT NULL DEFAULT false,
  "replaced_by_token_id" UUID,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_used_at" TIMESTAMPTZ(6),

  CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "refresh_tokens_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "refresh_tokens_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "refresh_tokens_tenant_id_token_hash_key" UNIQUE ("tenant_id", "token_hash"),
  CONSTRAINT "refresh_tokens_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "refresh_tokens_tenant_id_idx" ON "refresh_tokens"("tenant_id");
CREATE INDEX IF NOT EXISTS "refresh_tokens_tenant_id_user_id_idx" ON "refresh_tokens"("tenant_id", "user_id");
CREATE INDEX IF NOT EXISTS "refresh_tokens_tenant_id_family_id_idx" ON "refresh_tokens"("tenant_id", "family_id");

-- 3. Password Reset Tokens Table (Single-use, 30 min expiry)
CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "token_hash" VARCHAR(64) NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "used_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "password_reset_tokens_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "password_reset_tokens_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "password_reset_tokens_tenant_id_token_hash_key" UNIQUE ("tenant_id", "token_hash"),
  CONSTRAINT "password_reset_tokens_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "password_reset_tokens_tenant_id_idx" ON "password_reset_tokens"("tenant_id");
CREATE INDEX IF NOT EXISTS "password_reset_tokens_tenant_id_user_id_idx" ON "password_reset_tokens"("tenant_id", "user_id");

-- 4. Login Attempts Table (Progressive lockout per IP and account)
CREATE TABLE IF NOT EXISTS "login_attempts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "identifier" VARCHAR(255) NOT NULL,
  "ip_address" VARCHAR(45) NOT NULL,
  "failed_count" INTEGER NOT NULL DEFAULT 1,
  "locked_until" TIMESTAMPTZ(6),
  "last_failed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "login_attempts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "login_attempts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "login_attempts_tenant_id_identifier_ip_key" UNIQUE ("tenant_id", "identifier", "ip_address")
);

CREATE INDEX IF NOT EXISTS "login_attempts_tenant_id_idx" ON "login_attempts"("tenant_id");
CREATE INDEX IF NOT EXISTS "login_attempts_tenant_id_ip_idx" ON "login_attempts"("tenant_id", "ip_address");
CREATE INDEX IF NOT EXISTS "login_attempts_tenant_id_identifier_idx" ON "login_attempts"("tenant_id", "identifier");

-- ==============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- Mandatory: ENABLE and FORCE on every tenant-owned table.
-- USING & WITH CHECK on NULLIF(current_setting('app.tenant_id', true), '')::uuid
-- ==============================================================================

-- Invitations RLS
ALTER TABLE "invitations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invitations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "invitations_tenant_isolation_policy" ON "invitations";
CREATE POLICY "invitations_tenant_isolation_policy" ON "invitations"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- Refresh Tokens RLS
ALTER TABLE "refresh_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "refresh_tokens" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "refresh_tokens_tenant_isolation_policy" ON "refresh_tokens";
CREATE POLICY "refresh_tokens_tenant_isolation_policy" ON "refresh_tokens"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- Password Reset Tokens RLS
ALTER TABLE "password_reset_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "password_reset_tokens" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "password_reset_tokens_tenant_isolation_policy" ON "password_reset_tokens";
CREATE POLICY "password_reset_tokens_tenant_isolation_policy" ON "password_reset_tokens"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- Login Attempts RLS
ALTER TABLE "login_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "login_attempts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "login_attempts_tenant_isolation_policy" ON "login_attempts";
CREATE POLICY "login_attempts_tenant_isolation_policy" ON "login_attempts"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- ==============================================================================
-- PRIVILEGES AND GRANTS
-- ==============================================================================

-- Revoke all privileges on new tables from PUBLIC, anon, and authenticated
REVOKE ALL ON "invitations" FROM PUBLIC;
REVOKE ALL ON "refresh_tokens" FROM PUBLIC;
REVOKE ALL ON "password_reset_tokens" FROM PUBLIC;
REVOKE ALL ON "login_attempts" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "invitations" FROM anon;
    REVOKE ALL ON "refresh_tokens" FROM anon;
    REVOKE ALL ON "password_reset_tokens" FROM anon;
    REVOKE ALL ON "login_attempts" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "invitations" FROM authenticated;
    REVOKE ALL ON "refresh_tokens" FROM authenticated;
    REVOKE ALL ON "password_reset_tokens" FROM authenticated;
    REVOKE ALL ON "login_attempts" FROM authenticated;
  END IF;
END $$;

-- Grant minimal DML to app_runtime and app_jobs
GRANT SELECT, INSERT, UPDATE, DELETE ON "invitations" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "refresh_tokens" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "password_reset_tokens" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "login_attempts" TO app_runtime, app_jobs;

