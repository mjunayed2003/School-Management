-- ==============================================================================
-- Migration: 20261115060000_grading_module
-- Description:
-- 1. Create tables for Grading module:
--    - grade_scales, grade_scale_rows, grading_policies
-- 2. Enforce Row-Level Security (ENABLE & FORCE RLS) with tenant isolation policy.
-- 3. Composite unique keys (tenant_id, id) & composite FKs to prevent cross-tenant leaks.
-- 4. Revoke PUBLIC access and grant explicit DML privileges to app_runtime and app_jobs.
-- ==============================================================================

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE "GradeScaleType" AS ENUM ('GPA_5', 'CGPA_4', 'PERCENTAGE', 'CUSTOM');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "RoundingRule" AS ENUM ('HALF_UP', 'FLOOR', 'CEIL', 'NONE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. Grade Scales Table
CREATE TABLE IF NOT EXISTS "grade_scales" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "scale_type" "GradeScaleType" NOT NULL DEFAULT 'GPA_5',
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "grade_scales_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "grade_scales_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "grade_scales_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "grade_scales_tenant_id_name_key" UNIQUE ("tenant_id", "name")
);

CREATE INDEX IF NOT EXISTS "grade_scales_tenant_id_idx" ON "grade_scales"("tenant_id");

-- 3. Grade Scale Rows Table
CREATE TABLE IF NOT EXISTS "grade_scale_rows" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "grade_scale_id" UUID NOT NULL,
  "min_percentage" INTEGER NOT NULL,
  "max_percentage" INTEGER NOT NULL,
  "letter" VARCHAR(10) NOT NULL,
  "grade_point" INTEGER NOT NULL,
  "is_fail" BOOLEAN NOT NULL DEFAULT false,
  "description" VARCHAR(100),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "grade_scale_rows_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "grade_scale_rows_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "grade_scale_rows_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "grade_scale_rows_scale_fkey" FOREIGN KEY ("tenant_id", "grade_scale_id") REFERENCES "grade_scales"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "grade_scale_rows_tenant_id_idx" ON "grade_scale_rows"("tenant_id");
CREATE INDEX IF NOT EXISTS "grade_scale_rows_tenant_scale_idx" ON "grade_scale_rows"("tenant_id", "grade_scale_id");

-- 4. Grading Policies Table (Versioned, immutable once locked)
CREATE TABLE IF NOT EXISTS "grading_policies" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "grade_scale_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "is_locked" BOOLEAN NOT NULL DEFAULT false,
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "description" VARCHAR(255),
  "pass_mark_percentage" INTEGER NOT NULL DEFAULT 3300,
  "component_pass_required" BOOLEAN NOT NULL DEFAULT true,
  "fail_any_subject_fails_all" BOOLEAN NOT NULL DEFAULT true,
  "optional_subject_rule" JSONB NOT NULL DEFAULT '{"enabled":true,"bonusThresholdGradePoint":200,"failingOptionalFailsOverall":false}'::jsonb,
  "credit_weighted" BOOLEAN NOT NULL DEFAULT false,
  "rounding_rule" "RoundingRule" NOT NULL DEFAULT 'HALF_UP',
  "decimal_places" INTEGER NOT NULL DEFAULT 2,
  "tie_breaker_rules" JSONB NOT NULL DEFAULT '["GPA_DESC","TOTAL_MARKS_DESC","COMPULSORY_MARKS_DESC","ROLL_ASC"]'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "grading_policies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "grading_policies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "grading_policies_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "grading_policies_scale_fkey" FOREIGN KEY ("tenant_id", "grade_scale_id") REFERENCES "grade_scales"("tenant_id", "id") ON DELETE RESTRICT,
  CONSTRAINT "grading_policies_tenant_code_version_key" UNIQUE ("tenant_id", "code", "version")
);

CREATE INDEX IF NOT EXISTS "grading_policies_tenant_id_idx" ON "grading_policies"("tenant_id");
CREATE INDEX IF NOT EXISTS "grading_policies_tenant_code_idx" ON "grading_policies"("tenant_id", "code");

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- 1. Grade Scales RLS
ALTER TABLE "grade_scales" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "grade_scales" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "grade_scales_tenant_isolation_policy" ON "grade_scales";
CREATE POLICY "grade_scales_tenant_isolation_policy" ON "grade_scales"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 2. Grade Scale Rows RLS
ALTER TABLE "grade_scale_rows" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "grade_scale_rows" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "grade_scale_rows_tenant_isolation_policy" ON "grade_scale_rows";
CREATE POLICY "grade_scale_rows_tenant_isolation_policy" ON "grade_scale_rows"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 3. Grading Policies RLS
ALTER TABLE "grading_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "grading_policies" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "grading_policies_tenant_isolation_policy" ON "grading_policies";
CREATE POLICY "grading_policies_tenant_isolation_policy" ON "grading_policies"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- ==============================================================================
-- PRIVILEGES AND GRANTS
-- ==============================================================================

REVOKE ALL ON "grade_scales" FROM PUBLIC;
REVOKE ALL ON "grade_scale_rows" FROM PUBLIC;
REVOKE ALL ON "grading_policies" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "grade_scales" FROM anon;
    REVOKE ALL ON "grade_scale_rows" FROM anon;
    REVOKE ALL ON "grading_policies" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "grade_scales" FROM authenticated;
    REVOKE ALL ON "grade_scale_rows" FROM authenticated;
    REVOKE ALL ON "grading_policies" FROM authenticated;
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON "grade_scales" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "grade_scale_rows" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "grading_policies" TO app_runtime, app_jobs;

