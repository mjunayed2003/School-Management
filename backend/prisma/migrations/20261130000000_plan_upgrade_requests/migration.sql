-- CreateEnum
CREATE TYPE "PlanRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable: plan_upgrade_requests
CREATE TABLE "plan_upgrade_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "requested_plan" VARCHAR(50) NOT NULL,
    "requested_type" "InstitutionType" NOT NULL,
    "current_plan" VARCHAR(50) NOT NULL,
    "current_type" "InstitutionType" NOT NULL,
    "reason" TEXT,
    "status" "PlanRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_upgrade_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "fk_plan_upgrade_requests_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RLS: Security enforcement for tenant isolation
ALTER TABLE "plan_upgrade_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plan_upgrade_requests" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_plan_requests" ON "plan_upgrade_requests"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE INDEX "plan_upgrade_requests_tenant_id_idx" ON "plan_upgrade_requests"("tenant_id");
CREATE INDEX "plan_upgrade_requests_status_idx" ON "plan_upgrade_requests"("status");

-- Explicit Grants for app_runtime role
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON "plan_upgrade_requests" TO app_runtime;
    END IF;
END $$;
