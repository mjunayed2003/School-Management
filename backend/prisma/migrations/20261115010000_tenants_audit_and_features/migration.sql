-- ==============================================================================
-- Migration: 20261115010000_tenants_audit_and_features
-- Description:
-- 1. Updates tenants with Bangla/English names, validated subdomain, and institution type.
-- 2. Adds feature_flags table with RLS.
-- 3. Enhances audit_logs with cryptographic hash chain (prev_hash, hash, sequence_number),
--    enforces DB-level immutability via BEFORE UPDATE/DELETE trigger,
--    and revokes UPDATE, DELETE, and TRUNCATE from app_runtime and app_jobs.
-- ==============================================================================

-- 1. Update Tenants Table
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "name_bn" VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "name_en" VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "subdomain" VARCHAR(63) NOT NULL DEFAULT '';
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "institution_type" "InstitutionType" NOT NULL DEFAULT 'SCHOOL';

-- Sync initial subdomain from slug if empty
UPDATE "tenants" SET "subdomain" = "slug" WHERE "subdomain" = '' AND "slug" IS NOT NULL;
UPDATE "tenants" SET "name_en" = "name" WHERE "name_en" = '' AND "name" IS NOT NULL;
UPDATE "tenants" SET "name_bn" = "name" WHERE "name_bn" = '' AND "name" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "tenants_subdomain_key" ON "tenants"("subdomain");

-- 2. Create Feature Flags Table (Tenant-Owned)
CREATE TABLE IF NOT EXISTS "feature_flags" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "feature_key" VARCHAR(64) NOT NULL,
  "is_enabled" BOOLEAN NOT NULL DEFAULT false,
  "quota_limits" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "feature_flags_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "feature_flags_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "feature_flags_tenant_id_feature_key_key" UNIQUE ("tenant_id", "feature_key")
);

CREATE INDEX IF NOT EXISTS "feature_flags_tenant_id_idx" ON "feature_flags"("tenant_id");

-- RLS for feature_flags
ALTER TABLE "feature_flags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "feature_flags" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "feature_flags_tenant_isolation_policy" ON "feature_flags";
CREATE POLICY "feature_flags_tenant_isolation_policy" ON "feature_flags"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 3. Enhance Audit Logs for Tamper-Evident Hash Chain
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "sequence_number" BIGINT NOT NULL DEFAULT 1;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "prev_hash" VARCHAR(64);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "hash" VARCHAR(64) NOT NULL DEFAULT '';
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "actor_role" VARCHAR(64);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "metadata" JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS "audit_logs_tenant_id_sequence_number_key" ON "audit_logs"("tenant_id", "sequence_number");

-- 4. DB-Level Immutability for Audit Logs: Trigger forbidding UPDATE and DELETE
CREATE OR REPLACE FUNCTION audit_logs_prevent_modifications()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'SECURITY VIOLATION: audit_logs is append-only. UPDATE and DELETE statements are strictly forbidden.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON "audit_logs";

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON "audit_logs"
FOR EACH ROW
EXECUTE FUNCTION audit_logs_prevent_modifications();

-- 5. Privileges and Grants
-- Revoke UPDATE, DELETE, TRUNCATE on audit_logs from app roles and PUBLIC
REVOKE UPDATE, DELETE, TRUNCATE ON "audit_logs" FROM app_runtime, app_jobs, PUBLIC;
GRANT SELECT, INSERT ON "audit_logs" TO app_runtime, app_jobs;

-- Grant standard DML for feature_flags to app roles
GRANT SELECT, INSERT, UPDATE, DELETE ON "feature_flags" TO app_runtime, app_jobs;

