-- ============================================================================
-- Migration: 20261119020000_timetable
-- Domains: Academic Timetable, Scheduling, Rooms, Shifts, Substitution & Suggestions
-- Rules: Strict Multi-Tenancy, Forced RLS, Composite Foreign Keys, app_runtime GRANTs
-- ============================================================================

-- 1. timetable_rooms
CREATE TABLE IF NOT EXISTS "timetable_rooms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 40,
    "room_type" VARCHAR(50) NOT NULL DEFAULT 'CLASSROOM',
    "building" VARCHAR(100),
    "floor" VARCHAR(50),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_rooms_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "timetable_rooms_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "timetable_rooms_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "fk_timetable_rooms_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "timetable_rooms_tenant_type_idx" ON "timetable_rooms"("tenant_id", "room_type");

-- 2. timetable_shifts
CREATE TABLE IF NOT EXISTS "timetable_shifts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "start_time" VARCHAR(10) NOT NULL,
    "end_time" VARCHAR(10) NOT NULL,
    "operating_days" JSONB NOT NULL DEFAULT '["SUNDAY","MONDAY","TUESDAY","WEDNESDAY","THURSDAY"]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_shifts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "timetable_shifts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "timetable_shifts_tenant_id_name_key" UNIQUE ("tenant_id", "name"),
    CONSTRAINT "fk_timetable_shifts_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

-- 3. timetable_periods
CREATE TABLE IF NOT EXISTS "timetable_periods" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "shift_id" UUID NOT NULL,
    "period_number" INTEGER NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "start_time" VARCHAR(10) NOT NULL,
    "end_time" VARCHAR(10) NOT NULL,
    "is_break" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_periods_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "timetable_periods_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "timetable_periods_tenant_shift_period_key" UNIQUE ("tenant_id", "shift_id", "period_number"),
    CONSTRAINT "fk_timetable_periods_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_timetable_periods_shift" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "timetable_shifts"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "timetable_periods_tenant_shift_idx" ON "timetable_periods"("tenant_id", "shift_id");

-- 4. teacher_availabilities
CREATE TABLE IF NOT EXISTS "teacher_availabilities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "day_of_week" VARCHAR(20) NOT NULL,
    "period_id" UUID,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "reason" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teacher_availabilities_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "teacher_availabilities_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_teacher_availabilities_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "teacher_availabilities_tenant_teacher_day_idx" ON "teacher_availabilities"("tenant_id", "teacher_id", "day_of_week");

-- 5. teaching_loads
CREATE TABLE IF NOT EXISTS "teaching_loads" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "level_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "subject_name" VARCHAR(150) NOT NULL,
    "teacher_id" UUID NOT NULL,
    "weekly_periods_required" INTEGER NOT NULL DEFAULT 5,
    "consecutive_periods_required" INTEGER NOT NULL DEFAULT 1,
    "requires_lab_room" BOOLEAN NOT NULL DEFAULT false,
    "preferred_room_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teaching_loads_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "teaching_loads_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "teaching_loads_tenant_year_sec_sub_teach_key" UNIQUE ("tenant_id", "academic_year_id", "section_id", "subject_id", "teacher_id"),
    CONSTRAINT "fk_teaching_loads_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "teaching_loads_tenant_section_idx" ON "teaching_loads"("tenant_id", "section_id");
CREATE INDEX IF NOT EXISTS "teaching_loads_tenant_teacher_idx" ON "teaching_loads"("tenant_id", "teacher_id");

-- 6. timetables
CREATE TABLE IF NOT EXISTS "timetables" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "shift_id" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "version_number" INTEGER NOT NULL DEFAULT 1,
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "published_at" TIMESTAMPTZ(6),
    "published_by_id" UUID,
    "change_summary" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetables_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "timetables_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_timetables_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_timetables_shift" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "timetable_shifts"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "timetables_tenant_year_status_idx" ON "timetables"("tenant_id", "academic_year_id", "status");

-- 7. timetable_slots
CREATE TABLE IF NOT EXISTS "timetable_slots" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "timetable_id" UUID NOT NULL,
    "day_of_week" VARCHAR(20) NOT NULL,
    "period_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "subject_name" VARCHAR(150) NOT NULL,
    "is_lab" BOOLEAN NOT NULL DEFAULT false,
    "slot_group" VARCHAR(50),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_slots_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "timetable_slots_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    -- HARD CONSTRAINTS ENFORCED AT DATABASE LEVEL
    CONSTRAINT "uq_timetable_slot_teacher" UNIQUE ("tenant_id", "timetable_id", "day_of_week", "period_id", "teacher_id"),
    CONSTRAINT "uq_timetable_slot_room" UNIQUE ("tenant_id", "timetable_id", "day_of_week", "period_id", "room_id"),
    CONSTRAINT "uq_timetable_slot_section" UNIQUE ("tenant_id", "timetable_id", "day_of_week", "period_id", "section_id"),
    CONSTRAINT "fk_timetable_slots_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_timetable_slots_timetable" FOREIGN KEY ("tenant_id", "timetable_id") REFERENCES "timetables"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_timetable_slots_period" FOREIGN KEY ("tenant_id", "period_id") REFERENCES "timetable_periods"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_timetable_slots_room" FOREIGN KEY ("tenant_id", "room_id") REFERENCES "timetable_rooms"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "timetable_slots_tenant_timetable_idx" ON "timetable_slots"("tenant_id", "timetable_id");
CREATE INDEX IF NOT EXISTS "timetable_slots_tenant_teacher_idx" ON "timetable_slots"("tenant_id", "teacher_id");
CREATE INDEX IF NOT EXISTS "timetable_slots_tenant_section_idx" ON "timetable_slots"("tenant_id", "section_id");

-- 8. substitute_teacher_assignments
CREATE TABLE IF NOT EXISTS "substitute_teacher_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "timetable_slot_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "period_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "original_teacher_id" UUID NOT NULL,
    "substitute_teacher_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'ASSIGNED',
    "assigned_by_id" UUID NOT NULL,
    "notified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "substitute_teacher_assignments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "substitute_teacher_assignments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    -- HARD CONSTRAINT: No substitute teacher double booked on date and period
    CONSTRAINT "substitute_teacher_assignments_tenant_date_period_sub_key" UNIQUE ("tenant_id", "date", "period_id", "substitute_teacher_id"),
    -- One substitute assignment per slot per date
    CONSTRAINT "substitute_teacher_assignments_tenant_date_slot_key" UNIQUE ("tenant_id", "date", "timetable_slot_id"),
    CONSTRAINT "fk_substitute_assignments_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_substitute_assignments_slot" FOREIGN KEY ("tenant_id", "timetable_slot_id") REFERENCES "timetable_slots"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_substitute_assignments_period" FOREIGN KEY ("tenant_id", "period_id") REFERENCES "timetable_periods"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "substitute_assignments_tenant_sub_date_idx" ON "substitute_teacher_assignments"("tenant_id", "substitute_teacher_id", "date");

-- 9. timetable_audit_logs
CREATE TABLE IF NOT EXISTS "timetable_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "timetable_id" UUID NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "actor_id" UUID NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_audit_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "timetable_audit_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_timetable_audit_logs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_timetable_audit_logs_timetable" FOREIGN KEY ("tenant_id", "timetable_id") REFERENCES "timetables"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "timetable_audit_logs_tenant_timetable_idx" ON "timetable_audit_logs"("tenant_id", "timetable_id");

-- ============================================================================
-- ROW LEVEL SECURITY AND POLICIES
-- ============================================================================

-- 1. timetable_rooms
ALTER TABLE "timetable_rooms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "timetable_rooms" FORCE ROW LEVEL SECURITY;
CREATE POLICY timetable_rooms_tenant_isolation_policy ON "timetable_rooms"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 2. timetable_shifts
ALTER TABLE "timetable_shifts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "timetable_shifts" FORCE ROW LEVEL SECURITY;
CREATE POLICY timetable_shifts_tenant_isolation_policy ON "timetable_shifts"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 3. timetable_periods
ALTER TABLE "timetable_periods" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "timetable_periods" FORCE ROW LEVEL SECURITY;
CREATE POLICY timetable_periods_tenant_isolation_policy ON "timetable_periods"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 4. teacher_availabilities
ALTER TABLE "teacher_availabilities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "teacher_availabilities" FORCE ROW LEVEL SECURITY;
CREATE POLICY teacher_availabilities_tenant_isolation_policy ON "teacher_availabilities"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 5. teaching_loads
ALTER TABLE "teaching_loads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "teaching_loads" FORCE ROW LEVEL SECURITY;
CREATE POLICY teaching_loads_tenant_isolation_policy ON "teaching_loads"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 6. timetables
ALTER TABLE "timetables" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "timetables" FORCE ROW LEVEL SECURITY;
CREATE POLICY timetables_tenant_isolation_policy ON "timetables"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 7. timetable_slots
ALTER TABLE "timetable_slots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "timetable_slots" FORCE ROW LEVEL SECURITY;
CREATE POLICY timetable_slots_tenant_isolation_policy ON "timetable_slots"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 8. substitute_teacher_assignments
ALTER TABLE "substitute_teacher_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "substitute_teacher_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY substitute_teacher_assignments_tenant_isolation_policy ON "substitute_teacher_assignments"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 9. timetable_audit_logs
ALTER TABLE "timetable_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "timetable_audit_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY timetable_audit_logs_tenant_isolation_policy ON "timetable_audit_logs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime ROLE
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON "timetable_rooms" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "timetable_shifts" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "timetable_periods" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "teacher_availabilities" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "teaching_loads" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "timetables" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "timetable_slots" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "substitute_teacher_assignments" TO app_runtime;
REVOKE UPDATE, DELETE, TRUNCATE ON "timetable_audit_logs" FROM app_runtime, app_jobs, PUBLIC;
GRANT SELECT, INSERT ON "timetable_audit_logs" TO app_runtime, app_jobs;
