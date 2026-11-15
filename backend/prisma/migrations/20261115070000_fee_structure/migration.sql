-- ==============================================================================
-- Migration: 20261115070000_fee_structure
-- Description:
-- 1. Create tables for Fee Structure & Calculation module:
--    - fee_heads, student_categories, fee_plans, fee_plan_items,
--      installment_schedules, discount_rules, late_fine_rules
-- 2. Enforce Row-Level Security (ENABLE & FORCE RLS) with tenant isolation policy.
-- 3. Composite unique keys (tenant_id, id) & composite FKs to prevent cross-tenant leaks.
-- 4. Revoke PUBLIC access and grant explicit DML privileges to app_runtime and app_jobs.
-- ==============================================================================

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE "FeeHeadType" AS ENUM (
    'TUITION', 'ADMISSION', 'SESSION', 'EXAM', 'TRANSPORT',
    'HOSTEL', 'LIBRARY', 'ID_CARD', 'LABORATORY', 'CUSTOM'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "FeeFrequency" AS ENUM ('ONE_TIME', 'MONTHLY', 'TERM', 'YEARLY');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "DiscountType" AS ENUM ('PERCENT', 'FIXED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "DiscountCategory" AS ENUM (
    'SIBLING', 'CATEGORY_WAIVER', 'SCHOLARSHIP', 'STAFF_CHILD', 'MERIT', 'CUSTOM'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "LateFineType" AS ENUM ('FIXED', 'PER_DAY');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. Fee Heads Table
CREATE TABLE IF NOT EXISTS "fee_heads" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "name_bn" VARCHAR(100),
  "name_en" VARCHAR(100),
  "code" VARCHAR(50) NOT NULL,
  "type" "FeeHeadType" NOT NULL DEFAULT 'CUSTOM',
  "frequency" "FeeFrequency" NOT NULL DEFAULT 'MONTHLY',
  "is_refundable" BOOLEAN NOT NULL DEFAULT false,
  "description" VARCHAR(255),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "fee_heads_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fee_heads_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fee_heads_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "fee_heads_tenant_id_code_key" UNIQUE ("tenant_id", "code")
);

CREATE INDEX IF NOT EXISTS "fee_heads_tenant_id_idx" ON "fee_heads"("tenant_id");

-- 3. Student Categories Table (Data-driven quotas / categories)
CREATE TABLE IF NOT EXISTS "student_categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "name_bn" VARCHAR(100),
  "code" VARCHAR(50) NOT NULL,
  "description" VARCHAR(255),
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "student_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_categories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "student_categories_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "student_categories_tenant_id_code_key" UNIQUE ("tenant_id", "code")
);

CREATE INDEX IF NOT EXISTS "student_categories_tenant_id_idx" ON "student_categories"("tenant_id");

-- 4. Fee Plans Table (Versioned, immutable once locked)
CREATE TABLE IF NOT EXISTS "fee_plans" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "academic_year_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "is_locked" BOOLEAN NOT NULL DEFAULT false,
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "description" VARCHAR(255),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "fee_plans_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fee_plans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fee_plans_tenant_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fee_plans_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "fee_plans_tenant_code_version_key" UNIQUE ("tenant_id", "code", "version")
);

CREATE INDEX IF NOT EXISTS "fee_plans_tenant_id_idx" ON "fee_plans"("tenant_id");
CREATE INDEX IF NOT EXISTS "fee_plans_tenant_code_idx" ON "fee_plans"("tenant_id", "code");

-- 5. Fee Plan Items Table (Amounts in integer poisha)
CREATE TABLE IF NOT EXISTS "fee_plan_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "fee_plan_id" UUID NOT NULL,
  "fee_head_id" UUID NOT NULL,
  "level_id" UUID,
  "student_category_id" UUID,
  "subject_group_id" UUID,
  "shift_id" UUID,
  "amount" BIGINT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "fee_plan_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fee_plan_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fee_plan_items_tenant_plan_fkey" FOREIGN KEY ("tenant_id", "fee_plan_id") REFERENCES "fee_plans"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fee_plan_items_tenant_head_fkey" FOREIGN KEY ("tenant_id", "fee_head_id") REFERENCES "fee_heads"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fee_plan_items_tenant_level_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fee_plan_items_tenant_student_cat_fkey" FOREIGN KEY ("tenant_id", "student_category_id") REFERENCES "student_categories"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "fee_plan_items_tenant_subject_grp_fkey" FOREIGN KEY ("tenant_id", "subject_group_id") REFERENCES "subject_groups"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "fee_plan_items_tenant_shift_fkey" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "shifts"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "fee_plan_items_tenant_id_id_key" UNIQUE ("tenant_id", "id")
);

CREATE INDEX IF NOT EXISTS "fee_plan_items_tenant_id_idx" ON "fee_plan_items"("tenant_id");
CREATE INDEX IF NOT EXISTS "fee_plan_items_tenant_plan_idx" ON "fee_plan_items"("tenant_id", "fee_plan_id");

-- 6. Installment Schedules Table
CREATE TABLE IF NOT EXISTS "installment_schedules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "fee_plan_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "due_date" DATE NOT NULL,
  "percentage" INTEGER NOT NULL DEFAULT 10000,
  "installment_order" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "installment_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "installment_schedules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "installment_schedules_tenant_plan_fkey" FOREIGN KEY ("tenant_id", "fee_plan_id") REFERENCES "fee_plans"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "installment_schedules_tenant_id_id_key" UNIQUE ("tenant_id", "id")
);

CREATE INDEX IF NOT EXISTS "installment_schedules_tenant_id_idx" ON "installment_schedules"("tenant_id");
CREATE INDEX IF NOT EXISTS "installment_schedules_tenant_plan_idx" ON "installment_schedules"("tenant_id", "fee_plan_id");

-- 7. Discount Rules Table
CREATE TABLE IF NOT EXISTS "discount_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "fee_plan_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "category" "DiscountCategory" NOT NULL DEFAULT 'CUSTOM',
  "discount_type" "DiscountType" NOT NULL DEFAULT 'PERCENT',
  "discount_value" BIGINT NOT NULL,
  "is_stackable" BOOLEAN NOT NULL DEFAULT false,
  "priority" INTEGER NOT NULL DEFAULT 1,
  "min_siblings" INTEGER NOT NULL DEFAULT 0,
  "student_category_id" UUID,
  "applicable_fee_head_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "discount_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "discount_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "discount_rules_tenant_plan_fkey" FOREIGN KEY ("tenant_id", "fee_plan_id") REFERENCES "fee_plans"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "discount_rules_tenant_student_cat_fkey" FOREIGN KEY ("tenant_id", "student_category_id") REFERENCES "student_categories"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "discount_rules_tenant_id_id_key" UNIQUE ("tenant_id", "id")
);

CREATE INDEX IF NOT EXISTS "discount_rules_tenant_id_idx" ON "discount_rules"("tenant_id");
CREATE INDEX IF NOT EXISTS "discount_rules_tenant_plan_idx" ON "discount_rules"("tenant_id", "fee_plan_id");

-- 8. Late Fine Rules Table
CREATE TABLE IF NOT EXISTS "late_fine_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "fee_plan_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "fine_type" "LateFineType" NOT NULL DEFAULT 'FIXED',
  "amount" BIGINT NOT NULL,
  "grace_days" INTEGER NOT NULL DEFAULT 0,
  "max_fine_cap" BIGINT,
  "applicable_fee_head_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "late_fine_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "late_fine_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "late_fine_rules_tenant_plan_fkey" FOREIGN KEY ("tenant_id", "fee_plan_id") REFERENCES "fee_plans"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "late_fine_rules_tenant_id_id_key" UNIQUE ("tenant_id", "id")
);

CREATE INDEX IF NOT EXISTS "late_fine_rules_tenant_id_idx" ON "late_fine_rules"("tenant_id");
CREATE INDEX IF NOT EXISTS "late_fine_rules_tenant_plan_idx" ON "late_fine_rules"("tenant_id", "fee_plan_id");

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- 1. fee_heads RLS
ALTER TABLE "fee_heads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fee_heads" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "fee_heads_tenant_isolation_policy" ON "fee_heads";
CREATE POLICY "fee_heads_tenant_isolation_policy" ON "fee_heads"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 2. student_categories RLS
ALTER TABLE "student_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_categories" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "student_categories_tenant_isolation_policy" ON "student_categories";
CREATE POLICY "student_categories_tenant_isolation_policy" ON "student_categories"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 3. fee_plans RLS
ALTER TABLE "fee_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fee_plans" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "fee_plans_tenant_isolation_policy" ON "fee_plans";
CREATE POLICY "fee_plans_tenant_isolation_policy" ON "fee_plans"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 4. fee_plan_items RLS
ALTER TABLE "fee_plan_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fee_plan_items" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "fee_plan_items_tenant_isolation_policy" ON "fee_plan_items";
CREATE POLICY "fee_plan_items_tenant_isolation_policy" ON "fee_plan_items"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 5. installment_schedules RLS
ALTER TABLE "installment_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "installment_schedules" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "installment_schedules_tenant_isolation_policy" ON "installment_schedules";
CREATE POLICY "installment_schedules_tenant_isolation_policy" ON "installment_schedules"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 6. discount_rules RLS
ALTER TABLE "discount_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "discount_rules" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "discount_rules_tenant_isolation_policy" ON "discount_rules";
CREATE POLICY "discount_rules_tenant_isolation_policy" ON "discount_rules"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 7. late_fine_rules RLS
ALTER TABLE "late_fine_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "late_fine_rules" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "late_fine_rules_tenant_isolation_policy" ON "late_fine_rules";
CREATE POLICY "late_fine_rules_tenant_isolation_policy" ON "late_fine_rules"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- ==============================================================================
-- PRIVILEGES AND GRANTS
-- ==============================================================================

REVOKE ALL ON "fee_heads" FROM PUBLIC;
REVOKE ALL ON "student_categories" FROM PUBLIC;
REVOKE ALL ON "fee_plans" FROM PUBLIC;
REVOKE ALL ON "fee_plan_items" FROM PUBLIC;
REVOKE ALL ON "installment_schedules" FROM PUBLIC;
REVOKE ALL ON "discount_rules" FROM PUBLIC;
REVOKE ALL ON "late_fine_rules" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "fee_heads" FROM anon;
    REVOKE ALL ON "student_categories" FROM anon;
    REVOKE ALL ON "fee_plans" FROM anon;
    REVOKE ALL ON "fee_plan_items" FROM anon;
    REVOKE ALL ON "installment_schedules" FROM anon;
    REVOKE ALL ON "discount_rules" FROM anon;
    REVOKE ALL ON "late_fine_rules" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "fee_heads" FROM authenticated;
    REVOKE ALL ON "student_categories" FROM authenticated;
    REVOKE ALL ON "fee_plans" FROM authenticated;
    REVOKE ALL ON "fee_plan_items" FROM authenticated;
    REVOKE ALL ON "installment_schedules" FROM authenticated;
    REVOKE ALL ON "discount_rules" FROM authenticated;
    REVOKE ALL ON "late_fine_rules" FROM authenticated;
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON "fee_heads" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "student_categories" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "fee_plans" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "fee_plan_items" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "installment_schedules" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "discount_rules" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "late_fine_rules" TO app_runtime, app_jobs;

