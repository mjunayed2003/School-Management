-- ============================================================================
-- Migration: 20261121040000_reporting_and_gov_reports
-- Tables 291-294: Report Definitions, Scheduled Reports, Report Exports,
-- and Government Report Templates.
-- Strict Multi-Tenant Forced Row Level Security (RLS) & app_runtime GRANTs.
-- ============================================================================

-- 1. Create Enums
CREATE TYPE "ReportScheduleFrequency" AS ENUM (
  'DAILY',
  'WEEKLY',
  'MONTHLY'
);

CREATE TYPE "ReportExportFormat" AS ENUM (
  'CSV',
  'XLSX',
  'PDF'
);

CREATE TYPE "ScheduledReportStatus" AS ENUM (
  'ACTIVE',
  'PAUSED'
);

CREATE TYPE "ReportExportStatus" AS ENUM (
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'EXPIRED'
);

CREATE TYPE "GovReportType" AS ENUM (
  'EMIS_ENROLLMENT',
  'TEACHER_MPO_PROFILE',
  'RESULTS_SUMMARY',
  'INSTITUTION_PROFILE'
);

-- 2. Create Tables

-- 291. Tenant-Owned Table: Report Definitions (Safe Report Builder)
CREATE TABLE "report_definitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "branch_id" UUID,
  "name" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "dataset_id" VARCHAR(100) NOT NULL,
  "selected_fields" JSONB NOT NULL,
  "filters" JSONB NOT NULL DEFAULT '[]',
  "sorts" JSONB NOT NULL DEFAULT '[]',
  "include_sensitive" BOOLEAN NOT NULL DEFAULT false,
  "created_by_id" UUID NOT NULL,
  "is_public" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "report_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "report_definitions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "report_definitions_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "report_definitions_tenant_user_fkey" FOREIGN KEY ("tenant_id", "created_by_id")
    REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "report_definitions_tenant_branch_fkey" FOREIGN KEY ("tenant_id", "branch_id")
    REFERENCES "branches"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "report_definitions_tenant_id_dataset_id_idx" ON "report_definitions"("tenant_id", "dataset_id");
CREATE INDEX "report_definitions_tenant_id_created_by_id_idx" ON "report_definitions"("tenant_id", "created_by_id");
CREATE INDEX "report_definitions_tenant_id_branch_id_idx" ON "report_definitions"("tenant_id", "branch_id");

-- 292. Tenant-Owned Table: Scheduled Reports (Automated Delivery)
CREATE TABLE "scheduled_reports" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "branch_id" UUID,
  "report_definition_id" UUID NOT NULL,
  "frequency" "ReportScheduleFrequency" NOT NULL DEFAULT 'WEEKLY',
  "format" "ReportExportFormat" NOT NULL DEFAULT 'CSV',
  "recipient_user_ids" JSONB NOT NULL DEFAULT '[]',
  "recipient_emails" JSONB NOT NULL DEFAULT '[]',
  "status" "ScheduledReportStatus" NOT NULL DEFAULT 'ACTIVE',
  "include_sensitive" BOOLEAN NOT NULL DEFAULT false,
  "last_run_at" TIMESTAMPTZ(6),
  "next_run_at" TIMESTAMPTZ(6),
  "created_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "scheduled_reports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "scheduled_reports_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "scheduled_reports_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "scheduled_reports_tenant_user_fkey" FOREIGN KEY ("tenant_id", "created_by_id")
    REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "scheduled_reports_tenant_branch_fkey" FOREIGN KEY ("tenant_id", "branch_id")
    REFERENCES "branches"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "scheduled_reports_tenant_report_def_fkey" FOREIGN KEY ("tenant_id", "report_definition_id")
    REFERENCES "report_definitions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "scheduled_reports_tenant_id_report_def_idx" ON "scheduled_reports"("tenant_id", "report_definition_id");
CREATE INDEX "scheduled_reports_tenant_id_status_idx" ON "scheduled_reports"("tenant_id", "status");
CREATE INDEX "scheduled_reports_tenant_id_next_run_idx" ON "scheduled_reports"("tenant_id", "next_run_at");
CREATE INDEX "scheduled_reports_tenant_id_branch_id_idx" ON "scheduled_reports"("tenant_id", "branch_id");

-- 293. Tenant-Owned Table: Report Exports (Async Worker Output & Short-Lived Downloads)
CREATE TABLE "report_exports" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "branch_id" UUID,
  "report_definition_id" UUID,
  "dataset_id" VARCHAR(100) NOT NULL,
  "format" "ReportExportFormat" NOT NULL DEFAULT 'CSV',
  "file_name" VARCHAR(255) NOT NULL,
  "storage_path" VARCHAR(500) NOT NULL,
  "file_size_bytes" BIGINT NOT NULL DEFAULT 0,
  "row_count" INTEGER NOT NULL DEFAULT 0,
  "has_sensitive_fields" BOOLEAN NOT NULL DEFAULT false,
  "status" "ReportExportStatus" NOT NULL DEFAULT 'PENDING',
  "download_token" VARCHAR(100) NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "watermark_text" VARCHAR(500) NOT NULL,
  "created_by_id" UUID NOT NULL,
  "error_message" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "report_exports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "report_exports_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "report_exports_download_token_key" UNIQUE ("download_token"),
  CONSTRAINT "report_exports_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "report_exports_tenant_user_fkey" FOREIGN KEY ("tenant_id", "created_by_id")
    REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "report_exports_tenant_branch_fkey" FOREIGN KEY ("tenant_id", "branch_id")
    REFERENCES "branches"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "report_exports_tenant_report_def_fkey" FOREIGN KEY ("tenant_id", "report_definition_id")
    REFERENCES "report_definitions"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "report_exports_tenant_id_status_idx" ON "report_exports"("tenant_id", "status");
CREATE INDEX "report_exports_tenant_id_download_token_idx" ON "report_exports"("tenant_id", "download_token");
CREATE INDEX "report_exports_expires_at_idx" ON "report_exports"("expires_at");
CREATE INDEX "report_exports_tenant_id_branch_id_idx" ON "report_exports"("tenant_id", "branch_id");

-- 294. Tenant-Owned Table: Government Report Templates (EMIS & Board Mappings)
CREATE TABLE "gov_report_templates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "template_type" "GovReportType" NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "target_authority" VARCHAR(100) NOT NULL,
  "field_mappings" JSONB NOT NULL,
  "header_config" JSONB,
  "version" INTEGER NOT NULL DEFAULT 1,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "updated_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "gov_report_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "gov_report_templates_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "gov_report_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "gov_report_templates_tenant_user_fkey" FOREIGN KEY ("tenant_id", "updated_by_id")
    REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "gov_report_templates_tenant_id_template_type_idx" ON "gov_report_templates"("tenant_id", "template_type");
CREATE INDEX "gov_report_templates_tenant_id_is_active_idx" ON "gov_report_templates"("tenant_id", "is_active");

-- 3. Row Level Security (RLS) Configuration

-- Enable & Force RLS on all 4 tables
ALTER TABLE "report_definitions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "report_definitions" FORCE ROW LEVEL SECURITY;

ALTER TABLE "scheduled_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scheduled_reports" FORCE ROW LEVEL SECURITY;

ALTER TABLE "report_exports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "report_exports" FORCE ROW LEVEL SECURITY;

ALTER TABLE "gov_report_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "gov_report_templates" FORCE ROW LEVEL SECURITY;

-- 4. RLS Policies

-- report_definitions (Tenant outer boundary + Branch inner boundary)
CREATE POLICY "report_definitions_tenant_isolation" ON "report_definitions"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      "branch_id" IS NULL
      OR NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      (
        NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
        AND (
          "branch_id" IS NULL
          OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
        )
      )
      OR
      (
        COALESCE(NULLIF(current_setting('app.is_org_wide', true), '')::boolean, false) = false
        AND "branch_id" IS NOT NULL
        AND "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
      )
    )
  );

-- scheduled_reports (Tenant outer boundary + Branch inner boundary)
CREATE POLICY "scheduled_reports_tenant_isolation" ON "scheduled_reports"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      "branch_id" IS NULL
      OR NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      (
        NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
        AND (
          "branch_id" IS NULL
          OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
        )
      )
      OR
      (
        COALESCE(NULLIF(current_setting('app.is_org_wide', true), '')::boolean, false) = false
        AND "branch_id" IS NOT NULL
        AND "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
      )
    )
  );

-- report_exports (Tenant outer boundary + Branch inner boundary)
CREATE POLICY "report_exports_tenant_isolation" ON "report_exports"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      "branch_id" IS NULL
      OR NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      (
        NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
        AND (
          "branch_id" IS NULL
          OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
        )
      )
      OR
      (
        COALESCE(NULLIF(current_setting('app.is_org_wide', true), '')::boolean, false) = false
        AND "branch_id" IS NOT NULL
        AND "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
      )
    )
  );

-- gov_report_templates (Organization-wide within Tenant)
CREATE POLICY "gov_report_templates_tenant_isolation" ON "gov_report_templates"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

-- 5. System Permissions Seeding
INSERT INTO "permissions" ("id", "code", "module", "description")
VALUES
  (gen_random_uuid(), 'report.view', 'reporting', 'View allowed datasets and execute report queries'),
  (gen_random_uuid(), 'report.build', 'reporting', 'Create, edit, and configure custom report definitions'),
  (gen_random_uuid(), 'report.export', 'reporting', 'Export report results to CSV, XLSX, and PDF'),
  (gen_random_uuid(), 'report.schedule', 'reporting', 'Configure recurring automated report delivery'),
  (gen_random_uuid(), 'report.sensitive', 'reporting', 'Access sensitive and restricted fields (health, salary, NID)'),
  (gen_random_uuid(), 'gov.report.generate', 'gov-reports', 'Configure and generate official government/board reports')
ON CONFLICT ("code") DO NOTHING;

-- 6. GRANTs to app_runtime role
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      "report_definitions",
      "scheduled_reports",
      "report_exports",
      "gov_report_templates"
    TO app_runtime;
  END IF;
END $$;
