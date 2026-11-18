-- ==============================================================================
-- Migration: 20261118000000_lifecycle_promotion_certificates_idcards
-- Description: Promotion workflow, Certificates, and ID Cards module schema with
--              forced RLS, composite foreign keys, locked counters, and strict app_runtime DML grants.
-- ==============================================================================

-- 1. Create Enums
CREATE TYPE "PromotionAction" AS ENUM ('PROMOTE', 'REPEAT', 'TRANSFER_OUT', 'PASS_OUT');
CREATE TYPE "PromotionBatchStatus" AS ENUM ('PREVIEWED', 'COMMITTED', 'ROLLED_BACK');
CREATE TYPE "SectionAssignmentRule" AS ENUM ('KEEP_SECTION', 'MERIT_ORDER', 'ALPHABETICAL');
CREATE TYPE "UnpaidDuesAction" AS ENUM ('ALLOW_WITH_WARNING', 'BLOCK');
CREATE TYPE "CertificateTypeCode" AS ENUM ('TRANSFER_CERTIFICATE', 'TESTIMONIAL', 'CHARACTER_CERTIFICATE', 'BONAFIDE', 'STUDY_CERTIFICATE');
CREATE TYPE "CertificateStatus" AS ENUM ('REQUESTED', 'REVIEWED', 'APPROVED', 'ISSUED', 'REJECTED', 'REVOKED');
CREATE TYPE "IdCardHolderType" AS ENUM ('STUDENT', 'STAFF');
CREATE TYPE "IdCardStatus" AS ENUM ('ACTIVE', 'DEACTIVATED', 'EXPIRED', 'LOST', 'REPLACED');

-- 2. Create Table: promotion_rules
CREATE TABLE "promotion_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "from_level_id" UUID NOT NULL,
    "to_level_id" UUID,
    "min_attendance_percentage" DOUBLE PRECISION NOT NULL DEFAULT 75.0,
    "require_passing_result" BOOLEAN NOT NULL DEFAULT true,
    "unpaid_dues_action" "UnpaidDuesAction" NOT NULL DEFAULT 'ALLOW_WITH_WARNING',
    "section_assignment_rule" "SectionAssignmentRule" NOT NULL DEFAULT 'KEEP_SECTION',
    "rollback_window_days" INTEGER NOT NULL DEFAULT 7,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotion_rules_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "promotion_rules_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "promotion_rules_tenant_id_from_level_id_key" UNIQUE ("tenant_id", "from_level_id"),
    CONSTRAINT "promotion_rules_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "promotion_rules_from_level_fkey" FOREIGN KEY ("tenant_id", "from_level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "promotion_rules_to_level_fkey" FOREIGN KEY ("tenant_id", "to_level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "promotion_rules_tenant_id_idx" ON "promotion_rules"("tenant_id");

-- 3. Create Table: promotion_batches
CREATE TABLE "promotion_batches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "batch_number" VARCHAR(50) NOT NULL,
    "from_academic_year_id" UUID NOT NULL,
    "to_academic_year_id" UUID NOT NULL,
    "from_level_id" UUID NOT NULL,
    "from_section_id" UUID,
    "status" "PromotionBatchStatus" NOT NULL DEFAULT 'PREVIEWED',
    "total_students" INTEGER NOT NULL DEFAULT 0,
    "promoted_count" INTEGER NOT NULL DEFAULT 0,
    "repeated_count" INTEGER NOT NULL DEFAULT 0,
    "transferred_count" INTEGER NOT NULL DEFAULT 0,
    "passed_out_count" INTEGER NOT NULL DEFAULT 0,
    "section_assignment_rule" "SectionAssignmentRule" NOT NULL DEFAULT 'KEEP_SECTION',
    "committed_by_id" UUID,
    "committed_at" TIMESTAMPTZ(6),
    "rolled_back_by_id" UUID,
    "rolled_back_at" TIMESTAMPTZ(6),
    "rollback_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotion_batches_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "promotion_batches_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "promotion_batches_tenant_id_batch_number_key" UNIQUE ("tenant_id", "batch_number"),
    CONSTRAINT "promotion_batches_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "promotion_batches_from_academic_year_fkey" FOREIGN KEY ("tenant_id", "from_academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "promotion_batches_to_academic_year_fkey" FOREIGN KEY ("tenant_id", "to_academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "promotion_batches_from_level_fkey" FOREIGN KEY ("tenant_id", "from_level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "promotion_batches_from_section_fkey" FOREIGN KEY ("tenant_id", "from_section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "promotion_batches_committed_by_fkey" FOREIGN KEY ("tenant_id", "committed_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "promotion_batches_rolled_back_by_fkey" FOREIGN KEY ("tenant_id", "rolled_back_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "promotion_batches_tenant_id_from_to_idx" ON "promotion_batches"("tenant_id", "from_academic_year_id", "to_academic_year_id");

-- 4. Create Table: promotion_student_actions
CREATE TABLE "promotion_student_actions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "action" "PromotionAction" NOT NULL,
    "from_level_id" UUID NOT NULL,
    "from_section_id" UUID NOT NULL,
    "from_roll_number" VARCHAR(50) NOT NULL,
    "target_level_id" UUID,
    "target_section_id" UUID,
    "target_roll_number" VARCHAR(50),
    "exam_gpa" INTEGER,
    "is_exam_pass" BOOLEAN,
    "attendance_percentage" DOUBLE PRECISION,
    "due_amount_poisha" BIGINT NOT NULL DEFAULT 0,
    "is_overridden" BOOLEAN NOT NULL DEFAULT false,
    "override_reason" TEXT,
    "overridden_by_id" UUID,
    "created_enrollment_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotion_student_actions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "promotion_student_actions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "promotion_student_actions_batch_student_key" UNIQUE ("tenant_id", "batch_id", "student_id"),
    CONSTRAINT "promotion_student_actions_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "promotion_student_actions_batch_fkey" FOREIGN KEY ("tenant_id", "batch_id") REFERENCES "promotion_batches"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "promotion_student_actions_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "promotion_student_actions_from_level_fkey" FOREIGN KEY ("tenant_id", "from_level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "promotion_student_actions_from_section_fkey" FOREIGN KEY ("tenant_id", "from_section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "promotion_student_actions_target_level_fkey" FOREIGN KEY ("tenant_id", "target_level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "promotion_student_actions_target_section_fkey" FOREIGN KEY ("tenant_id", "target_section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "promotion_student_actions_tenant_student_idx" ON "promotion_student_actions"("tenant_id", "student_id");
CREATE INDEX "promotion_student_actions_tenant_batch_idx" ON "promotion_student_actions"("tenant_id", "batch_id");

-- 5. Create Table: certificate_counters
CREATE TABLE "certificate_counters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "type_code" "CertificateTypeCode" NOT NULL,
    "prefix" VARCHAR(20) NOT NULL DEFAULT 'CERT',
    "last_number" BIGINT NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificate_counters_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "certificate_counters_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "certificate_counters_tenant_type_key" UNIQUE ("tenant_id", "type_code"),
    CONSTRAINT "certificate_counters_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "certificate_counters_tenant_id_idx" ON "certificate_counters"("tenant_id");

-- 6. Create Table: certificate_templates
CREATE TABLE "certificate_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "type_code" "CertificateTypeCode" NOT NULL,
    "title_bn" VARCHAR(255) NOT NULL,
    "title_en" VARCHAR(255) NOT NULL,
    "body_template_bn" TEXT NOT NULL,
    "body_template_en" TEXT NOT NULL,
    "require_dues_cleared" BOOLEAN NOT NULL DEFAULT false,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificate_templates_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "certificate_templates_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "certificate_templates_tenant_type_key" UNIQUE ("tenant_id", "type_code"),
    CONSTRAINT "certificate_templates_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "certificate_templates_tenant_id_idx" ON "certificate_templates"("tenant_id");

-- 7. Create Table: certificate_records
CREATE TABLE "certificate_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "certificate_number" VARCHAR(50) NOT NULL,
    "type_code" "CertificateTypeCode" NOT NULL,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "status" "CertificateStatus" NOT NULL DEFAULT 'REQUESTED',
    "verification_code" VARCHAR(64) NOT NULL DEFAULT gen_random_uuid(),
    "qr_code_data" TEXT,
    "reason" TEXT,
    "custom_fields" JSONB NOT NULL DEFAULT '{}',
    "rejection_reason" TEXT,
    "revocation_reason" TEXT,
    "revoked_at" TIMESTAMPTZ(6),
    "revoked_by_id" UUID,
    "is_duplicate" BOOLEAN NOT NULL DEFAULT false,
    "duplicate_count" INTEGER NOT NULL DEFAULT 0,
    "requested_by_id" UUID NOT NULL,
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "issued_by_id" UUID,
    "issued_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificate_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "certificate_records_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "certificate_records_tenant_cert_num_key" UNIQUE ("tenant_id", "certificate_number"),
    CONSTRAINT "certificate_records_verification_code_key" UNIQUE ("verification_code"),
    CONSTRAINT "certificate_records_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "certificate_records_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "certificate_records_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "certificate_records_requested_by_fkey" FOREIGN KEY ("tenant_id", "requested_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "certificate_records_reviewed_by_fkey" FOREIGN KEY ("tenant_id", "reviewed_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "certificate_records_approved_by_fkey" FOREIGN KEY ("tenant_id", "approved_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "certificate_records_issued_by_fkey" FOREIGN KEY ("tenant_id", "issued_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "certificate_records_revoked_by_fkey" FOREIGN KEY ("tenant_id", "revoked_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "certificate_records_tenant_student_idx" ON "certificate_records"("tenant_id", "student_id");
CREATE INDEX "certificate_records_tenant_type_status_idx" ON "certificate_records"("tenant_id", "type_code", "status");
CREATE INDEX "certificate_records_verification_code_idx" ON "certificate_records"("verification_code");

-- 8. Create Table: id_card_records
CREATE TABLE "id_card_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "card_number" VARCHAR(50) NOT NULL,
    "card_holder_type" "IdCardHolderType" NOT NULL,
    "student_id" UUID,
    "user_id" UUID,
    "academic_year_id" UUID,
    "section_id" UUID,
    "opaque_signed_token" VARCHAR(255) NOT NULL,
    "status" "IdCardStatus" NOT NULL DEFAULT 'ACTIVE',
    "issue_date" DATE NOT NULL,
    "expiry_date" DATE NOT NULL,
    "reissued_count" INTEGER NOT NULL DEFAULT 0,
    "previous_card_id" UUID,
    "deactivation_reason" TEXT,
    "deactivated_at" TIMESTAMPTZ(6),
    "deactivated_by_id" UUID,
    "generated_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "id_card_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "id_card_records_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "id_card_records_tenant_card_number_key" UNIQUE ("tenant_id", "card_number"),
    CONSTRAINT "id_card_records_opaque_token_key" UNIQUE ("opaque_signed_token"),
    CONSTRAINT "id_card_records_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "id_card_records_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "id_card_records_user_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "id_card_records_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "id_card_records_section_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "id_card_records_generated_by_fkey" FOREIGN KEY ("tenant_id", "generated_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "id_card_records_deactivated_by_fkey" FOREIGN KEY ("tenant_id", "deactivated_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "id_card_records_tenant_student_status_idx" ON "id_card_records"("tenant_id", "student_id", "status");
CREATE INDEX "id_card_records_tenant_user_status_idx" ON "id_card_records"("tenant_id", "user_id", "status");
CREATE INDEX "id_card_records_opaque_token_idx" ON "id_card_records"("opaque_signed_token");

-- 9. Enable and FORCE Row-Level Security on all new tenant tables
ALTER TABLE "promotion_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "promotion_rules" FORCE ROW LEVEL SECURITY;

ALTER TABLE "promotion_batches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "promotion_batches" FORCE ROW LEVEL SECURITY;

ALTER TABLE "promotion_student_actions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "promotion_student_actions" FORCE ROW LEVEL SECURITY;

ALTER TABLE "certificate_counters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "certificate_counters" FORCE ROW LEVEL SECURITY;

ALTER TABLE "certificate_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "certificate_templates" FORCE ROW LEVEL SECURITY;

ALTER TABLE "certificate_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "certificate_records" FORCE ROW LEVEL SECURITY;

ALTER TABLE "id_card_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "id_card_records" FORCE ROW LEVEL SECURITY;

-- 10. Create Strict Tenant Isolation Policies
CREATE POLICY "tenant_isolation_policy" ON "promotion_rules"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "promotion_batches"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "promotion_student_actions"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "certificate_counters"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "certificate_templates"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "certificate_records"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "id_card_records"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 11. Grant Permissions to app_runtime Role
GRANT SELECT, INSERT, UPDATE, DELETE ON "promotion_rules" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "promotion_batches" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "promotion_student_actions" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "certificate_counters" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "certificate_templates" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "certificate_records" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "id_card_records" TO app_runtime;
