-- ============================================================================
-- Migration: 20261121020000_ai_module
-- Tables 287-290: AI Tenant Settings, AI Usage (Token Accounting & Cost Caps),
-- AI Drafts (Human-in-the-Loop Review), and Student Performance Risk Snapshots.
-- Strict Multi-Tenant Forced Row Level Security (RLS) & app_runtime GRANTs.
-- ============================================================================

-- 1. Create Enums
CREATE TYPE "AiDraftType" AS ENUM (
  'QUESTION',
  'LESSON_PLAN'
);

CREATE TYPE "AiDraftStatus" AS ENUM (
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED'
);

CREATE TYPE "StudentRiskLevel" AS ENUM (
  'LOW',
  'MEDIUM',
  'HIGH'
);

-- 2. Create Tables

-- 287. Tenant-Owned Table: AI Tenant Settings
CREATE TABLE "ai_tenant_settings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "is_ai_enabled" BOOLEAN NOT NULL DEFAULT true,
  "is_risk_indicator_enabled" BOOLEAN NOT NULL DEFAULT true,
  "monthly_cost_cap_usd_cents" INTEGER NOT NULL DEFAULT 5000,
  "rate_limit_per_minute" INTEGER NOT NULL DEFAULT 20,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "ai_tenant_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_tenant_settings_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "ai_tenant_settings_tenant_id_key" UNIQUE ("tenant_id"),
  CONSTRAINT "ai_tenant_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 288. Tenant-Owned Table: AI Usage (Metadata & Cost Accounting, No PII)
CREATE TABLE "ai_usage" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "actor_id" UUID NOT NULL,
  "action" VARCHAR(100) NOT NULL,
  "provider" VARCHAR(50) NOT NULL,
  "model" VARCHAR(100) NOT NULL,
  "prompt_tokens" INTEGER NOT NULL,
  "completion_tokens" INTEGER NOT NULL,
  "total_tokens" INTEGER NOT NULL,
  "cost_usd_cents" DECIMAL(10, 4) NOT NULL,
  "duration_ms" INTEGER NOT NULL,
  "status" VARCHAR(50) NOT NULL,
  "metadata" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_usage_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "ai_usage_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 289. Tenant-Owned Table: AI Drafts (Human-in-the-Loop Review)
CREATE TABLE "ai_drafts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "author_id" UUID NOT NULL,
  "type" "AiDraftType" NOT NULL,
  "status" "AiDraftStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "subject_id" UUID,
  "level_id" UUID,
  "title" VARCHAR(255) NOT NULL,
  "content" JSONB NOT NULL,
  "metadata" JSONB,
  "reviewed_by_id" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "rejection_reason" TEXT,
  "approved_entity_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "ai_drafts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_drafts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "ai_drafts_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 290. Tenant-Owned Table: Student Performance Risk Snapshots
CREATE TABLE "risk_snapshots" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "academic_year_id" UUID,
  "calculated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "overall_risk_score" DECIMAL(5, 2) NOT NULL,
  "risk_level" "StudentRiskLevel" NOT NULL,
  "factors" JSONB NOT NULL,
  "attendance_score" DECIMAL(5, 2),
  "academic_score" DECIMAL(5, 2),
  "fees_due_score" DECIMAL(5, 2),
  "assignment_score" DECIMAL(5, 2),
  "is_advisory_only" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "risk_snapshots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "risk_snapshots_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "risk_snapshots_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "risk_snapshots_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id")
    REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 3. Create Indexes
CREATE INDEX "ai_usage_tenant_id_created_at_idx" ON "ai_usage"("tenant_id", "created_at");
CREATE INDEX "ai_usage_tenant_id_actor_id_idx" ON "ai_usage"("tenant_id", "actor_id");
CREATE INDEX "ai_drafts_tenant_id_status_idx" ON "ai_drafts"("tenant_id", "status");
CREATE INDEX "ai_drafts_tenant_id_author_id_idx" ON "ai_drafts"("tenant_id", "author_id");
CREATE INDEX "risk_snapshots_tenant_id_student_id_idx" ON "risk_snapshots"("tenant_id", "student_id");
CREATE INDEX "risk_snapshots_tenant_id_risk_level_idx" ON "risk_snapshots"("tenant_id", "risk_level");

-- 4. Enable & Force Row Level Security (RLS) on all tables

ALTER TABLE "ai_tenant_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_tenant_settings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_ai_tenant_settings_isolation" ON "ai_tenant_settings"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "ai_usage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_usage" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_ai_usage_isolation" ON "ai_usage"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "ai_drafts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_drafts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_ai_drafts_isolation" ON "ai_drafts"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "risk_snapshots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "risk_snapshots" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_risk_snapshots_isolation" ON "risk_snapshots"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 5. Grants to app_runtime role
GRANT ALL ON TABLE "ai_tenant_settings" TO app_runtime;
GRANT ALL ON TABLE "ai_usage" TO app_runtime;
GRANT ALL ON TABLE "ai_drafts" TO app_runtime;
GRANT ALL ON TABLE "risk_snapshots" TO app_runtime;
