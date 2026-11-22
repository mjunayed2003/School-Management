-- ==============================================================================
-- Migration: 20261121070000_onboarding_and_offboarding_module
-- Description: Tenant Onboarding Wizard, Legacy Data Migration, Demo Mode,
--              Platform Tenant Provisioning, and Tenant Offboarding & Deletion
-- ==============================================================================

-- 1. Create Onboarding Enums
DO $$ BEGIN
    CREATE TYPE "OnboardingStep" AS ENUM (
        'BRANDING',
        'ACADEMIC_TEMPLATE',
        'GRADING_SYSTEM',
        'FEE_STRUCTURE',
        'DATA_IMPORT',
        'SMS_WALLET',
        'TEST_NOTIFICATION',
        'GO_LIVE_REVIEW'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "OnboardingStatus" AS ENUM (
        'IN_PROGRESS',
        'PENDING_APPROVAL',
        'APPROVED',
        'REJECTED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "MigrationEntityType" AS ENUM (
        'STUDENTS',
        'TEACHERS',
        'GUARDIANS',
        'OPENING_FEES',
        'PREVIOUS_RESULTS'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "MigrationBatchStatus" AS ENUM (
        'VALIDATING',
        'DRY_RUN_PASSED',
        'DRY_RUN_FAILED',
        'COMMITTING',
        'COMPLETED',
        'ROLLED_BACK',
        'FAILED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "OffboardingStatus" AS ENUM (
        'REQUESTED',
        'EXPORT_GENERATED',
        'RETENTION_PENDING',
        'DELETION_IN_PROGRESS',
        'DELETED',
        'CANCELLED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Extend TenantStatus Enum & Tenant table
DO $$ BEGIN
    ALTER TYPE "TenantStatus" ADD VALUE IF NOT EXISTS 'ONBOARDING';
    ALTER TYPE "TenantStatus" ADD VALUE IF NOT EXISTS 'OFFBOARDING';
EXCEPTION
    WHEN others THEN null;
END $$;

ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "is_demo" BOOLEAN NOT NULL DEFAULT false;

-- 3. Create Table: tenant_onboarding_checklists
CREATE TABLE IF NOT EXISTS "tenant_onboarding_checklists" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "current_step" "OnboardingStep" NOT NULL DEFAULT 'BRANDING',
    "status" "OnboardingStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "completed_steps" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "step_data" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "submitted_for_review_at" TIMESTAMPTZ(6),
    "reviewed_by_user_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_onboarding_checklists_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "tenant_onboarding_checklists_tenant_id_key" UNIQUE ("tenant_id"),
    CONSTRAINT "tenant_onboarding_checklists_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "tenant_onboarding_checklists_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 4. Create Table: legacy_migration_batches
CREATE TABLE IF NOT EXISTS "legacy_migration_batches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "entity_type" "MigrationEntityType" NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "total_rows" INTEGER NOT NULL DEFAULT 0,
    "valid_rows" INTEGER NOT NULL DEFAULT 0,
    "error_rows" INTEGER NOT NULL DEFAULT 0,
    "imported_rows" INTEGER NOT NULL DEFAULT 0,
    "status" "MigrationBatchStatus" NOT NULL DEFAULT 'VALIDATING',
    "column_mapping" JSONB NOT NULL,
    "validation_errors" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "rollback_window_expires_at" TIMESTAMPTZ(6),
    "is_rolled_back" BOOLEAN NOT NULL DEFAULT false,
    "rolled_back_at" TIMESTAMPTZ(6),
    "rolled_back_by_user_id" UUID,
    "created_entity_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legacy_migration_batches_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "legacy_migration_batches_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "legacy_migration_batches_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 5. Create Table: tenant_offboarding_records
CREATE TABLE IF NOT EXISTS "tenant_offboarding_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "target_tenant_id" UUID NOT NULL,
    "tenant_slug" VARCHAR(100) NOT NULL,
    "tenant_name" VARCHAR(255) NOT NULL,
    "requested_by_user_id" UUID NOT NULL,
    "approved_by_user_id" UUID,
    "status" "OffboardingStatus" NOT NULL DEFAULT 'REQUESTED',
    "export_file_url" VARCHAR(1000),
    "export_encryption_key_id" VARCHAR(100),
    "export_checksum_sha256" VARCHAR(64),
    "export_expires_at" TIMESTAMPTZ(6),
    "retention_ends_at" TIMESTAMPTZ(6),
    "deleted_at" TIMESTAMPTZ(6),
    "verification_report" JSONB,
    "verification_certificate" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_offboarding_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "tenant_offboarding_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- 6. Indexes
CREATE INDEX IF NOT EXISTS "legacy_migration_batches_tenant_id_entity_type_idx" ON "legacy_migration_batches"("tenant_id", "entity_type");
CREATE INDEX IF NOT EXISTS "legacy_migration_batches_tenant_id_status_idx" ON "legacy_migration_batches"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "tenant_offboarding_records_target_tenant_id_idx" ON "tenant_offboarding_records"("target_tenant_id");
CREATE INDEX IF NOT EXISTS "tenant_offboarding_records_status_idx" ON "tenant_offboarding_records"("status");

-- 7. Row-Level Security Policies (Tenant Isolation & Platform Bypass)
ALTER TABLE "tenant_onboarding_checklists" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_onboarding_checklists" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenant_onboarding_checklists_isolation" ON "tenant_onboarding_checklists"
    AS PERMISSIVE
    FOR ALL
    TO app_runtime, app_jobs
    USING (
        (current_setting('app.is_platform', true) = 'true')
        OR (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    )
    WITH CHECK (
        (current_setting('app.is_platform', true) = 'true')
        OR (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    );

ALTER TABLE "legacy_migration_batches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "legacy_migration_batches" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenant_legacy_migration_batches_isolation" ON "legacy_migration_batches"
    AS PERMISSIVE
    FOR ALL
    TO app_runtime, app_jobs
    USING (
        (current_setting('app.is_platform', true) = 'true')
        OR (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    )
    WITH CHECK (
        (current_setting('app.is_platform', true) = 'true')
        OR (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    );

ALTER TABLE "tenant_offboarding_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_offboarding_records" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_offboarding_records_isolation" ON "tenant_offboarding_records";
CREATE POLICY "tenant_offboarding_records_isolation" ON "tenant_offboarding_records"
    AS PERMISSIVE
    FOR ALL
    TO app_runtime, app_jobs
    USING (
        (current_setting('app.is_platform', true) = 'true')
        OR (target_tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    )
    WITH CHECK (
        (current_setting('app.is_platform', true) = 'true')
        OR (target_tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    );

-- 8. Grant Least-Privilege DML Permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON "tenant_onboarding_checklists" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "legacy_migration_batches" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "tenant_offboarding_records" TO app_runtime, app_jobs;

-- 9. Seed Permissions
INSERT INTO "permissions" ("id", "code", "module", "description")
VALUES
    (gen_random_uuid(), 'onboarding.manage', 'onboarding', 'Manage tenant onboarding checklist, data migration, and wizard progress'),
    (gen_random_uuid(), 'platform.tenant.provision', 'platform', 'Platform super admin: provision new tenant, assign initial plan, invite principal'),
    (gen_random_uuid(), 'platform.tenant.export', 'platform', 'Platform super admin: initiate full encrypted tenant data export'),
    (gen_random_uuid(), 'platform.tenant.offboard', 'platform', 'Platform super admin: execute tenant offboarding, retention, and verified cascade deletion')
ON CONFLICT ("code") DO NOTHING;
