-- ==============================================================================
-- Migration: 20261115080000_branding_module
-- Description:
-- 1. Create table tenant_brandings for tenant-level logos, colors, names, and contacts.
-- 2. Enforce Row-Level Security (ENABLE & FORCE RLS) with tenant isolation policy.
-- 3. Composite unique keys (tenant_id, id) & composite FKs to prevent cross-tenant leaks.
-- 4. Revoke PUBLIC access and grant explicit DML privileges to app_runtime and app_jobs.
-- ==============================================================================

-- 1. Tenant Brandings Table
CREATE TABLE IF NOT EXISTS "tenant_brandings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "logo_path" VARCHAR(255),
  "favicon_path" VARCHAR(255),
  "primary_color" VARCHAR(20) NOT NULL DEFAULT '#1E40AF',
  "secondary_color" VARCHAR(20) NOT NULL DEFAULT '#F3F4F6',
  "institution_name_bn" VARCHAR(200) NOT NULL,
  "institution_name_en" VARCHAR(200) NOT NULL,
  "institution_name_ar" VARCHAR(200),
  "address" VARCHAR(255),
  "phone" VARCHAR(50),
  "email" VARCHAR(100),
  "website" VARCHAR(100),
  "eiin" VARCHAR(50),
  "registration_number" VARCHAR(100),
  "header_text" VARCHAR(255),
  "footer_text" VARCHAR(255),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "tenant_brandings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "tenant_brandings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "tenant_brandings_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "tenant_brandings_tenant_id_key" UNIQUE ("tenant_id")
);

CREATE INDEX IF NOT EXISTS "tenant_brandings_tenant_id_idx" ON "tenant_brandings"("tenant_id");

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE "tenant_brandings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_brandings" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_brandings_tenant_isolation_policy" ON "tenant_brandings";
CREATE POLICY "tenant_brandings_tenant_isolation_policy" ON "tenant_brandings"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- ==============================================================================
-- PRIVILEGES AND GRANTS
-- ==============================================================================

REVOKE ALL ON "tenant_brandings" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "tenant_brandings" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "tenant_brandings" FROM authenticated;
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON "tenant_brandings" TO app_runtime, app_jobs;

