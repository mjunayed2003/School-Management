-- ============================================================================
-- Migration: 20261118120000_welfare_discipline_health_counseling
-- Restricted-Class Data: Discipline, Health Records, Counseling & Access Logs
-- Mandatory RLS, FORCE RLS, Composite Foreign Keys, and DML GRANTs
-- ============================================================================

-- 1. Create Enums
CREATE TYPE "DisciplineSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "DisciplineIncidentType" AS ENUM ('BULLYING', 'DISRUPTION', 'ACADEMIC_DISHONESTY', 'VANDALISM', 'SUBSTANCE', 'ATTENDANCE_VIOLATION', 'UNIFORM_VIOLATION', 'OTHER');
CREATE TYPE "HealthUpdateRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "CounselingSessionType" AS ENUM ('INDIVIDUAL', 'GROUP', 'ACADEMIC', 'BEHAVIORAL', 'TRAUMA', 'CRISIS');
CREATE TYPE "WelfareModuleType" AS ENUM ('DISCIPLINE', 'HEALTH', 'COUNSELING');
CREATE TYPE "WelfareAccessAction" AS ENUM ('READ', 'EMERGENCY_READ', 'BREAKGLASS_READ');

-- 2. Table: discipline_incidents
CREATE TABLE "discipline_incidents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "incident_number" VARCHAR(50) NOT NULL,
    "incident_date" DATE NOT NULL,
    "incident_type" "DisciplineIncidentType" NOT NULL,
    "severity" "DisciplineSeverity" NOT NULL DEFAULT 'LOW',
    "title" VARCHAR(255) NOT NULL,
    "description_encrypted" TEXT NOT NULL,
    "action_taken" TEXT NOT NULL,
    "follow_up" TEXT,
    "internal_notes_encrypted" TEXT,
    "student_id" UUID NOT NULL,
    "reported_by_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "notify_guardian" BOOLEAN NOT NULL DEFAULT true,
    "guardian_notified_at" TIMESTAMPTZ(6),
    "deleted_at" TIMESTAMPTZ(6),
    "anonymized_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "discipline_incidents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "discipline_incidents_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "discipline_incidents_tenant_id_incident_number_key" UNIQUE ("tenant_id", "incident_number"),
    CONSTRAINT "discipline_incidents_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "discipline_incidents_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "discipline_incidents_reported_by_fkey" FOREIGN KEY ("tenant_id", "reported_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT,
    CONSTRAINT "discipline_incidents_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE SET NULL
);

CREATE INDEX "discipline_incidents_tenant_id_student_id_idx" ON "discipline_incidents"("tenant_id", "student_id");
CREATE INDEX "discipline_incidents_tenant_id_reported_by_id_idx" ON "discipline_incidents"("tenant_id", "reported_by_id");
CREATE INDEX "discipline_incidents_tenant_id_incident_date_idx" ON "discipline_incidents"("tenant_id", "incident_date");

-- 3. Table: student_health_records
CREATE TABLE "student_health_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "allergies_encrypted" TEXT,
    "chronic_conditions_encrypted" TEXT,
    "medications_encrypted" TEXT,
    "vaccination_records_encrypted" TEXT,
    "disabilities_special_needs_encrypted" TEXT,
    "doctor_info_encrypted" TEXT,
    "blood_group" VARCHAR(10),
    "emergency_contact_name" VARCHAR(150),
    "emergency_contact_phone" VARCHAR(50),
    "emergency_contact_relation" VARCHAR(50),
    "last_updated_by_id" UUID,
    "deleted_at" TIMESTAMPTZ(6),
    "anonymized_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_health_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_health_records_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "student_health_records_tenant_id_student_id_key" UNIQUE ("tenant_id", "student_id"),
    CONSTRAINT "student_health_records_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "student_health_records_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX "student_health_records_tenant_id_student_id_idx" ON "student_health_records"("tenant_id", "student_id");

-- 4. Table: health_update_requests
CREATE TABLE "health_update_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "proposed_changes_encrypted" TEXT NOT NULL,
    "status" "HealthUpdateRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "health_update_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "health_update_requests_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "health_update_requests_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "health_update_requests_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "health_update_requests_requested_by_fkey" FOREIGN KEY ("tenant_id", "requested_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "health_update_requests_reviewed_by_fkey" FOREIGN KEY ("tenant_id", "reviewed_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL
);

CREATE INDEX "health_update_requests_tenant_id_student_id_idx" ON "health_update_requests"("tenant_id", "student_id");
CREATE INDEX "health_update_requests_tenant_id_status_idx" ON "health_update_requests"("tenant_id", "status");

-- 5. Table: counseling_sessions
CREATE TABLE "counseling_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "session_number" VARCHAR(50) NOT NULL,
    "student_id" UUID NOT NULL,
    "counselor_id" UUID NOT NULL,
    "session_date" TIMESTAMPTZ(6) NOT NULL,
    "session_type" "CounselingSessionType" NOT NULL,
    "notes_encrypted" TEXT NOT NULL,
    "action_plan_encrypted" TEXT,
    "shared_summary" TEXT,
    "is_shared_with_guardian" BOOLEAN NOT NULL DEFAULT false,
    "is_shared_with_student" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMPTZ(6),
    "anonymized_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "counseling_sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "counseling_sessions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "counseling_sessions_tenant_id_session_number_key" UNIQUE ("tenant_id", "session_number"),
    CONSTRAINT "counseling_sessions_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "counseling_sessions_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "counseling_sessions_counselor_fkey" FOREIGN KEY ("tenant_id", "counselor_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT
);

CREATE INDEX "counseling_sessions_tenant_id_student_id_idx" ON "counseling_sessions"("tenant_id", "student_id");
CREATE INDEX "counseling_sessions_tenant_id_counselor_id_idx" ON "counseling_sessions"("tenant_id", "counselor_id");
CREATE INDEX "counseling_sessions_tenant_id_session_date_idx" ON "counseling_sessions"("tenant_id", "session_date");

-- 6. Table: counseling_break_glass_accesses
CREATE TABLE "counseling_break_glass_accesses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "principal_id" UUID NOT NULL,
    "counselor_id" UUID,
    "student_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "notified_at" TIMESTAMPTZ(6),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "counseling_break_glass_accesses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "counseling_break_glass_accesses_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "counseling_break_glass_accesses_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "counseling_break_glass_accesses_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "counseling_break_glass_accesses_principal_fkey" FOREIGN KEY ("tenant_id", "principal_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT
);

CREATE INDEX "counseling_break_glass_accesses_tenant_id_student_id_is_active_idx" ON "counseling_break_glass_accesses"("tenant_id", "student_id", "is_active");
CREATE INDEX "counseling_break_glass_accesses_tenant_id_principal_id_idx" ON "counseling_break_glass_accesses"("tenant_id", "principal_id");

-- 7. Table: welfare_access_logs
CREATE TABLE "welfare_access_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "actor_role" VARCHAR(64),
    "module" "WelfareModuleType" NOT NULL,
    "action" "WelfareAccessAction" NOT NULL,
    "record_id" VARCHAR(100) NOT NULL,
    "student_id" UUID NOT NULL,
    "reason_code" VARCHAR(64) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "welfare_access_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "welfare_access_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "welfare_access_logs_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "welfare_access_logs_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "welfare_access_logs_user_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL
);

CREATE INDEX "welfare_access_logs_tenant_id_student_id_module_idx" ON "welfare_access_logs"("tenant_id", "student_id", "module");
CREATE INDEX "welfare_access_logs_tenant_id_user_id_created_at_idx" ON "welfare_access_logs"("tenant_id", "user_id", "created_at");
CREATE INDEX "welfare_access_logs_tenant_id_created_at_idx" ON "welfare_access_logs"("tenant_id", "created_at");

-- 8. Table: welfare_retention_policies
CREATE TABLE "welfare_retention_policies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "retention_years" INTEGER NOT NULL DEFAULT 7,
    "anonymize_after_years" INTEGER NOT NULL DEFAULT 5,
    "hard_delete_after_years" INTEGER NOT NULL DEFAULT 10,
    "auto_run_enabled" BOOLEAN NOT NULL DEFAULT true,
    "last_run_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "welfare_retention_policies_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "welfare_retention_policies_tenant_id_key" UNIQUE ("tenant_id"),
    CONSTRAINT "welfare_retention_policies_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "welfare_retention_policies_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

-- ============================================================================
-- 9. ROW LEVEL SECURITY (RLS) POLICIES AND FORCING
-- ============================================================================

-- discipline_incidents
ALTER TABLE "discipline_incidents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "discipline_incidents" FORCE ROW LEVEL SECURITY;
CREATE POLICY discipline_incidents_tenant_isolation_policy ON "discipline_incidents"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- student_health_records
ALTER TABLE "student_health_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_health_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY student_health_records_tenant_isolation_policy ON "student_health_records"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- health_update_requests
ALTER TABLE "health_update_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "health_update_requests" FORCE ROW LEVEL SECURITY;
CREATE POLICY health_update_requests_tenant_isolation_policy ON "health_update_requests"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- counseling_sessions
ALTER TABLE "counseling_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "counseling_sessions" FORCE ROW LEVEL SECURITY;
CREATE POLICY counseling_sessions_tenant_isolation_policy ON "counseling_sessions"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- counseling_break_glass_accesses
ALTER TABLE "counseling_break_glass_accesses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "counseling_break_glass_accesses" FORCE ROW LEVEL SECURITY;
CREATE POLICY counseling_break_glass_accesses_tenant_isolation_policy ON "counseling_break_glass_accesses"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- welfare_access_logs
ALTER TABLE "welfare_access_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "welfare_access_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY welfare_access_logs_tenant_isolation_policy ON "welfare_access_logs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- welfare_retention_policies
ALTER TABLE "welfare_retention_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "welfare_retention_policies" FORCE ROW LEVEL SECURITY;
CREATE POLICY welfare_retention_policies_tenant_isolation_policy ON "welfare_retention_policies"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- 10. GRANTS TO app_runtime ROLE
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON "discipline_incidents" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "student_health_records" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "health_update_requests" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "counseling_sessions" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "counseling_break_glass_accesses" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "welfare_access_logs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "welfare_retention_policies" TO app_runtime;
