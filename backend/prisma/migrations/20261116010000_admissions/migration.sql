-- CreateEnum
CREATE TYPE "AdmissionCycleStatus" AS ENUM ('DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AdmissionApplicationStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'TEST_SCHEDULED', 'TEST_RESULT_ENTERED', 'SHORTLISTED', 'WAITLISTED', 'SELECTED', 'OFFER_SENT', 'ACCEPTED', 'ENROLLED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "AdmissionDocumentType" AS ENUM ('BIRTH_CERTIFICATE', 'PREVIOUS_TRANSCRIPT', 'PHOTO', 'GUARDIAN_NID', 'QUOTA_CERTIFICATE', 'OTHER');

-- CreateTable: admission_cycles
CREATE TABLE "admission_cycles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "level_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "open_date" TIMESTAMPTZ(6) NOT NULL,
    "close_date" TIMESTAMPTZ(6) NOT NULL,
    "seat_count" INTEGER NOT NULL,
    "application_fee" BIGINT NOT NULL DEFAULT 0,
    "fee_plan_id" UUID,
    "required_documents" JSONB NOT NULL DEFAULT '[]',
    "eligibility_rules" JSONB NOT NULL DEFAULT '{}',
    "status" "AdmissionCycleStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "admission_cycles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "admission_cycles_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "admission_cycles_tenant_id_academic_year_id_level_id_name_key" UNIQUE ("tenant_id", "academic_year_id", "level_id", "name"),
    CONSTRAINT "admission_cycles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "admission_cycles_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "admission_cycles_level_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: admission_applications
CREATE TABLE "admission_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "tracking_code" VARCHAR(32) NOT NULL,
    "status" "AdmissionApplicationStatus" NOT NULL DEFAULT 'SUBMITTED',
    "name_en" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150) NOT NULL,
    "name_ar" VARCHAR(150),
    "date_of_birth" DATE NOT NULL,
    "gender" "Gender" NOT NULL,
    "religion" "Religion",
    "blood_group" "BloodGroup",
    "birth_reg_no" TEXT NOT NULL,
    "birth_reg_no_bidx" VARCHAR(64) NOT NULL,
    "address" JSONB NOT NULL DEFAULT '{}',
    "photo_storage_path" VARCHAR(500),
    "previous_school" VARCHAR(255),
    "previous_gpa" DECIMAL(4, 2),
    "category_id" UUID,
    "guardian_name_en" VARCHAR(150) NOT NULL,
    "guardian_name_bn" VARCHAR(150),
    "guardian_relationship" "GuardianRelationshipType" NOT NULL DEFAULT 'FATHER',
    "guardian_phone" TEXT NOT NULL,
    "guardian_phone_bidx" VARCHAR(64) NOT NULL,
    "guardian_phone_last4" VARCHAR(4) NOT NULL,
    "guardian_nid" TEXT,
    "guardian_nid_bidx" VARCHAR(64),
    "test_scheduled_at" TIMESTAMPTZ(6),
    "test_venue" VARCHAR(255),
    "test_roll_number" VARCHAR(50),
    "test_marks" DECIMAL(5, 2),
    "test_marks_breakdown" JSONB,
    "merit_score" DECIMAL(7, 4),
    "merit_rank" INTEGER,
    "quota_applied" VARCHAR(50),
    "enrolled_student_id" UUID,
    "enrolled_at" TIMESTAMPTZ(6),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "admission_applications_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "admission_applications_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "admission_applications_tenant_id_tracking_code_key" UNIQUE ("tenant_id", "tracking_code"),
    CONSTRAINT "admission_applications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "admission_applications_cycle_fkey" FOREIGN KEY ("tenant_id", "cycle_id") REFERENCES "admission_cycles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: admission_documents
CREATE TABLE "admission_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "document_type" "AdmissionDocumentType" NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "storage_path" VARCHAR(500) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verified_by_id" UUID,
    "verified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "admission_documents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "admission_documents_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "admission_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "admission_documents_application_fkey" FOREIGN KEY ("tenant_id", "application_id") REFERENCES "admission_applications"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: admission_workflow_logs
CREATE TABLE "admission_workflow_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "from_status" "AdmissionApplicationStatus" NOT NULL,
    "to_status" "AdmissionApplicationStatus" NOT NULL,
    "actor_id" VARCHAR(100) NOT NULL,
    "actor_type" VARCHAR(50) NOT NULL DEFAULT 'STAFF',
    "note" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_workflow_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "admission_workflow_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "admission_workflow_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "admission_workflow_logs_application_fkey" FOREIGN KEY ("tenant_id", "application_id") REFERENCES "admission_applications"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: admission_merit_lists
CREATE TABLE "admission_merit_lists" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "list_title" VARCHAR(150) NOT NULL,
    "criteria" JSONB NOT NULL DEFAULT '{}',
    "is_frozen" BOOLEAN NOT NULL DEFAULT false,
    "frozen_at" TIMESTAMPTZ(6),
    "frozen_by_id" UUID,
    "unfrozen_reason" TEXT,
    "unfrozen_at" TIMESTAMPTZ(6),
    "unfrozen_by_id" UUID,
    "rankings" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "admission_merit_lists_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "admission_merit_lists_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "admission_merit_lists_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "admission_merit_lists_cycle_fkey" FOREIGN KEY ("tenant_id", "cycle_id") REFERENCES "admission_cycles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Indexes
CREATE INDEX "admission_cycles_tenant_id_idx" ON "admission_cycles"("tenant_id");
CREATE INDEX "admission_cycles_tenant_id_status_idx" ON "admission_cycles"("tenant_id", "status");
CREATE INDEX "admission_cycles_tenant_id_dates_idx" ON "admission_cycles"("tenant_id", "open_date", "close_date");

CREATE INDEX "admission_applications_tenant_id_idx" ON "admission_applications"("tenant_id");
CREATE INDEX "admission_applications_tenant_id_cycle_id_idx" ON "admission_applications"("tenant_id", "cycle_id");
CREATE INDEX "admission_applications_tenant_id_status_idx" ON "admission_applications"("tenant_id", "status");
CREATE INDEX "admission_applications_status_check_idx" ON "admission_applications"("tenant_id", "tracking_code", "guardian_phone_last4");
CREATE INDEX "admission_applications_brn_bidx" ON "admission_applications"("tenant_id", "birth_reg_no_bidx");
CREATE INDEX "admission_applications_phone_bidx" ON "admission_applications"("tenant_id", "guardian_phone_bidx");

CREATE INDEX "admission_documents_tenant_id_idx" ON "admission_documents"("tenant_id");
CREATE INDEX "admission_documents_tenant_id_app_idx" ON "admission_documents"("tenant_id", "application_id");

CREATE INDEX "admission_workflow_logs_tenant_id_idx" ON "admission_workflow_logs"("tenant_id");
CREATE INDEX "admission_workflow_logs_tenant_id_app_idx" ON "admission_workflow_logs"("tenant_id", "application_id");

CREATE INDEX "admission_merit_lists_tenant_id_idx" ON "admission_merit_lists"("tenant_id");
CREATE INDEX "admission_merit_lists_tenant_id_cycle_idx" ON "admission_merit_lists"("tenant_id", "cycle_id");

-- Security: Enable & Force Row-Level Security (RLS)
ALTER TABLE "admission_cycles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admission_cycles" FORCE ROW LEVEL SECURITY;

ALTER TABLE "admission_applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admission_applications" FORCE ROW LEVEL SECURITY;

ALTER TABLE "admission_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admission_documents" FORCE ROW LEVEL SECURITY;

ALTER TABLE "admission_workflow_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admission_workflow_logs" FORCE ROW LEVEL SECURITY;

ALTER TABLE "admission_merit_lists" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admission_merit_lists" FORCE ROW LEVEL SECURITY;

-- Tenant Isolation Policies
CREATE POLICY "admission_cycles_tenant_isolation_policy" ON "admission_cycles"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "admission_applications_tenant_isolation_policy" ON "admission_applications"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "admission_documents_tenant_isolation_policy" ON "admission_documents"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "admission_workflow_logs_tenant_isolation_policy" ON "admission_workflow_logs"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "admission_merit_lists_tenant_isolation_policy" ON "admission_merit_lists"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- Security: Grants to app_runtime (non-superuser DML role)
GRANT SELECT, INSERT, UPDATE, DELETE ON "admission_cycles" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "admission_applications" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "admission_documents" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "admission_workflow_logs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "admission_merit_lists" TO app_runtime;

