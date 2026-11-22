-- ==============================================================================
-- Migration: 20261115040000_platform_super_admin
-- Description:
-- 1. Creates platform master tables: super_admins, super_admin_sessions, impersonation_sessions.
-- 2. Revokes PUBLIC access and grants explicit DML privileges to app_runtime and app_jobs.
-- ==============================================================================

-- 1. Platform Master Table: Super Admins
CREATE TABLE IF NOT EXISTS "super_admins" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "email" VARCHAR(255) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "full_name" VARCHAR(255) NOT NULL,
  "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,
  "two_factor_secret" VARCHAR(255),
  "two_factor_last_step" BIGINT,
  "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_login_at" TIMESTAMPTZ(6),

  CONSTRAINT "super_admins_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "super_admins_email_key" UNIQUE ("email")
);

-- 2. Platform Master Table: Super Admin Sessions
CREATE TABLE IF NOT EXISTS "super_admin_sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "super_admin_id" UUID NOT NULL,
  "token_hash" VARCHAR(64) NOT NULL,
  "ip_address" VARCHAR(45),
  "user_agent" VARCHAR(255),
  "is_revoked" BOOLEAN NOT NULL DEFAULT false,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "super_admin_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "super_admin_sessions_token_hash_key" UNIQUE ("token_hash"),
  CONSTRAINT "super_admin_sessions_super_admin_id_fkey" FOREIGN KEY ("super_admin_id") REFERENCES "super_admins"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "super_admin_sessions_super_admin_id_idx" ON "super_admin_sessions"("super_admin_id");

-- 3. Platform Master Table: Impersonation Sessions & Auditing
CREATE TABLE IF NOT EXISTS "impersonation_sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "super_admin_id" UUID NOT NULL,
  "tenant_id" UUID NOT NULL,
  "target_user_id" UUID NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "is_read_only" BOOLEAN NOT NULL DEFAULT true,
  "is_revoked" BOOLEAN NOT NULL DEFAULT false,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revoked_at" TIMESTAMPTZ(6),
  "revoked_by" UUID,

  CONSTRAINT "impersonation_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "impersonation_sessions_super_admin_id_idx" ON "impersonation_sessions"("super_admin_id");
CREATE INDEX IF NOT EXISTS "impersonation_sessions_tenant_target_idx" ON "impersonation_sessions"("tenant_id", "target_user_id");

-- RLS for impersonation_sessions
ALTER TABLE "impersonation_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "impersonation_sessions" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "impersonation_sessions_isolation" ON "impersonation_sessions";
CREATE POLICY "impersonation_sessions_isolation" ON "impersonation_sessions"
  AS PERMISSIVE
  FOR ALL
  TO app_runtime, app_jobs
  USING (
    (current_setting('app.is_platform', true) = 'true')
    OR ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  )
  WITH CHECK (
    (current_setting('app.is_platform', true) = 'true')
    OR ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  );

-- 4. Privileges and Grants for Platform Master Tables
REVOKE ALL ON "super_admins" FROM PUBLIC;
REVOKE ALL ON "super_admin_sessions" FROM PUBLIC;
REVOKE ALL ON "impersonation_sessions" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "super_admins" FROM anon;
    REVOKE ALL ON "super_admin_sessions" FROM anon;
    REVOKE ALL ON "impersonation_sessions" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "super_admins" FROM authenticated;
    REVOKE ALL ON "super_admin_sessions" FROM authenticated;
    REVOKE ALL ON "impersonation_sessions" FROM authenticated;
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON "super_admins" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "super_admin_sessions" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "impersonation_sessions" TO app_runtime, app_jobs;

