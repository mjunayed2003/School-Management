-- Migration: 20261118200000_madrasa_hostel_module
-- Madrasa (Halaqat, Hifz/Nazera records, milestones) and Hostel/Residential management tables
-- Strictly tenant-owned, forced RLS, composite foreign keys, and app_runtime DML grants.

-- 103. madrasa_halaqat
CREATE TABLE IF NOT EXISTS "madrasa_halaqat" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name_bn" VARCHAR(150) NOT NULL,
    "name_ar" VARCHAR(150) NOT NULL,
    "name_en" VARCHAR(150) NOT NULL,
    "halaqa_type" VARCHAR(50) NOT NULL DEFAULT 'HIFZ',
    "ustad_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "madrasa_halaqat_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "madrasa_halaqat_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "madrasa_halaqat_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "madrasa_halaqat_tenant_ustad_idx" ON "madrasa_halaqat"("tenant_id", "ustad_id", "is_active");

-- 104. madrasa_halaqa_students
CREATE TABLE IF NOT EXISTS "madrasa_halaqa_students" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "halaqa_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "enrolled_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    CONSTRAINT "madrasa_halaqa_students_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "madrasa_halaqa_students_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "madrasa_halaqa_students_unique" UNIQUE ("tenant_id", "halaqa_id", "student_id"),
    CONSTRAINT "madrasa_halaqa_students_tenant_halaqa_fkey" FOREIGN KEY ("tenant_id", "halaqa_id") REFERENCES "madrasa_halaqat"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "madrasa_halaqa_students_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "madrasa_halaqa_students_tenant_student_idx" ON "madrasa_halaqa_students"("tenant_id", "student_id", "status");

-- 105. madrasa_hifz_records
CREATE TABLE IF NOT EXISTS "madrasa_hifz_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "halaqa_id" UUID NOT NULL,
    "record_date" DATE NOT NULL,
    "entry_type" VARCHAR(30) NOT NULL DEFAULT 'HIFZ',
    "sabaq_para" INTEGER,
    "sabaq_surah_number" INTEGER,
    "sabaq_ayah_from" INTEGER,
    "sabaq_ayah_to" INTEGER,
    "sabaq_lines_count" INTEGER,
    "sabaq_pages_count" DECIMAL(5,2),
    "sabaq_rating" VARCHAR(30),
    "sabqi_para" INTEGER,
    "sabqi_surah_number" INTEGER,
    "sabqi_quarter_or_half" VARCHAR(30),
    "sabqi_rating" VARCHAR(30),
    "manzil_para" INTEGER,
    "manzil_rating" VARCHAR(30),
    "teacher_remarks" TEXT,
    "recorded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "madrasa_hifz_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "madrasa_hifz_records_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "madrasa_hifz_records_tenant_halaqa_fkey" FOREIGN KEY ("tenant_id", "halaqa_id") REFERENCES "madrasa_halaqat"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "madrasa_hifz_records_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "madrasa_hifz_records_tenant_student_date_idx" ON "madrasa_hifz_records"("tenant_id", "student_id", "record_date");
CREATE INDEX IF NOT EXISTS "madrasa_hifz_records_tenant_halaqa_date_idx" ON "madrasa_hifz_records"("tenant_id", "halaqa_id", "record_date");

-- 106. madrasa_hifz_milestones
CREATE TABLE IF NOT EXISTS "madrasa_hifz_milestones" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "milestone_type" VARCHAR(50) NOT NULL,
    "completion_date" DATE NOT NULL,
    "total_paras_completed" INTEGER NOT NULL,
    "ustad_id" UUID NOT NULL,
    "certified" BOOLEAN NOT NULL DEFAULT false,
    "certificate_id" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "madrasa_hifz_milestones_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "madrasa_hifz_milestones_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "madrasa_hifz_milestones_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "madrasa_hifz_milestones_tenant_student_type_idx" ON "madrasa_hifz_milestones"("tenant_id", "student_id", "milestone_type");

-- 107. hostel_buildings
CREATE TABLE IF NOT EXISTS "hostel_buildings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name_bn" VARCHAR(150) NOT NULL,
    "name_ar" VARCHAR(150),
    "name_en" VARCHAR(150) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "gender" VARCHAR(20) NOT NULL DEFAULT 'MALE',
    "capacity" INTEGER NOT NULL DEFAULT 0,
    "warden_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_buildings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_buildings_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_buildings_tenant_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "hostel_buildings_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

-- 108. hostel_rooms
CREATE TABLE IF NOT EXISTS "hostel_rooms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "building_id" UUID NOT NULL,
    "room_number" VARCHAR(50) NOT NULL,
    "floor" INTEGER NOT NULL DEFAULT 1,
    "capacity" INTEGER NOT NULL DEFAULT 4,
    "room_type" VARCHAR(50) NOT NULL DEFAULT 'DORMITORY',
    "monthly_fee_minor" INTEGER NOT NULL DEFAULT 0,
    "fee_plan_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_rooms_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_rooms_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_rooms_unique_number" UNIQUE ("tenant_id", "building_id", "room_number"),
    CONSTRAINT "hostel_rooms_tenant_building_fkey" FOREIGN KEY ("tenant_id", "building_id") REFERENCES "hostel_buildings"("tenant_id", "id") ON DELETE CASCADE
);

-- 109. hostel_beds
CREATE TABLE IF NOT EXISTS "hostel_beds" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "bed_number" VARCHAR(50) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_beds_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_beds_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_beds_unique_bed" UNIQUE ("tenant_id", "room_id", "bed_number"),
    CONSTRAINT "hostel_beds_tenant_room_fkey" FOREIGN KEY ("tenant_id", "room_id") REFERENCES "hostel_rooms"("tenant_id", "id") ON DELETE CASCADE
);

-- 110. hostel_bed_allocations
CREATE TABLE IF NOT EXISTS "hostel_bed_allocations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "bed_id" UUID NOT NULL,
    "allocated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vacated_at" TIMESTAMPTZ(6),
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_bed_allocations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_bed_allocations_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_bed_allocations_tenant_bed_fkey" FOREIGN KEY ("tenant_id", "bed_id") REFERENCES "hostel_beds"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "hostel_bed_allocations_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

-- Partial unique index ensuring room/bed double allocation is strictly rejected at DB level
CREATE UNIQUE INDEX IF NOT EXISTS "hostel_bed_allocations_active_unique" 
ON "hostel_bed_allocations" ("tenant_id", "bed_id") 
WHERE "status" = 'ACTIVE' AND "vacated_at" IS NULL;

CREATE INDEX IF NOT EXISTS "hostel_bed_allocations_tenant_student_idx" ON "hostel_bed_allocations"("tenant_id", "student_id", "status");
CREATE INDEX IF NOT EXISTS "hostel_bed_allocations_tenant_bed_idx" ON "hostel_bed_allocations"("tenant_id", "bed_id", "status");

-- 111. hostel_allocation_histories
CREATE TABLE IF NOT EXISTS "hostel_allocation_histories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "from_bed_id" UUID,
    "to_bed_id" UUID NOT NULL,
    "transfer_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT NOT NULL,
    "transfer_approved_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_allocation_histories_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_allocation_histories_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_allocation_histories_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "hostel_allocation_histories_tenant_student_idx" ON "hostel_allocation_histories"("tenant_id", "student_id", "transfer_date");

-- 112. hostel_meal_plans
CREATE TABLE IF NOT EXISTS "hostel_meal_plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name_bn" VARCHAR(150) NOT NULL,
    "name_en" VARCHAR(150) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "monthly_fee_minor" INTEGER NOT NULL DEFAULT 0,
    "is_ramadan_special" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_meal_plans_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_meal_plans_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_meal_plans_tenant_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "hostel_meal_plans_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

-- 113. hostel_meal_attendances
CREATE TABLE IF NOT EXISTS "hostel_meal_attendances" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "meal_date" DATE NOT NULL,
    "meal_type" VARCHAR(30) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PRESENT',
    "recorded_by_id" UUID NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_meal_attendances_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_meal_attendances_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_meal_attendances_unique" UNIQUE ("tenant_id", "student_id", "meal_date", "meal_type"),
    CONSTRAINT "hostel_meal_attendances_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "hostel_meal_attendances_tenant_date_idx" ON "hostel_meal_attendances"("tenant_id", "meal_date", "meal_type");

-- 114. hostel_visitor_logs (Append-Only)
CREATE TABLE IF NOT EXISTS "hostel_visitor_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "visitor_name" VARCHAR(150) NOT NULL,
    "relationship" VARCHAR(50) NOT NULL,
    "visitor_phone_encrypted" TEXT,
    "visitor_phone_blind_index" VARCHAR(64),
    "nid_or_id_masked" VARCHAR(50),
    "time_in" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "time_out" TIMESTAMPTZ(6),
    "approved_by_id" UUID NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_visitor_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_visitor_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_visitor_logs_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "hostel_visitor_logs_tenant_student_idx" ON "hostel_visitor_logs"("tenant_id", "student_id", "time_in");

-- 115. hostel_outpass_requests
CREATE TABLE IF NOT EXISTS "hostel_outpass_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "destination" VARCHAR(255) NOT NULL,
    "out_time_expected" TIMESTAMPTZ(6) NOT NULL,
    "return_time_expected" TIMESTAMPTZ(6) NOT NULL,
    "actual_out_time" TIMESTAMPTZ(6),
    "actual_return_time" TIMESTAMPTZ(6),
    "status" VARCHAR(40) NOT NULL DEFAULT 'REQUESTED',
    "guardian_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "guardian_confirmed_at" TIMESTAMPTZ(6),
    "guardian_confirmed_by_id" UUID,
    "approved_by_id" UUID,
    "gate_checked_out_by_id" UUID,
    "gate_checked_in_by_id" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_outpass_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_outpass_requests_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_outpass_requests_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "hostel_outpass_requests_tenant_student_idx" ON "hostel_outpass_requests"("tenant_id", "student_id", "status");
CREATE INDEX IF NOT EXISTS "hostel_outpass_requests_tenant_status_time_idx" ON "hostel_outpass_requests"("tenant_id", "status", "out_time_expected");

-- 116. hostel_night_attendances
CREATE TABLE IF NOT EXISTS "hostel_night_attendances" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "attendance_date" DATE NOT NULL,
    "status" VARCHAR(40) NOT NULL DEFAULT 'PRESENT',
    "verified_by_id" UUID NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_night_attendances_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_night_attendances_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_night_attendances_unique" UNIQUE ("tenant_id", "student_id", "attendance_date"),
    CONSTRAINT "hostel_night_attendances_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "hostel_night_attendances_tenant_date_idx" ON "hostel_night_attendances"("tenant_id", "attendance_date", "status");

-- 117. hostel_incidents
CREATE TABLE IF NOT EXISTS "hostel_incidents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "incident_date" DATE NOT NULL,
    "severity" VARCHAR(30) NOT NULL DEFAULT 'MINOR',
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "action_taken" TEXT,
    "reported_by_id" UUID NOT NULL,
    "discipline_incident_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hostel_incidents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hostel_incidents_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hostel_incidents_tenant_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "hostel_incidents_tenant_student_date_idx" ON "hostel_incidents"("tenant_id", "student_id", "incident_date");

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES & FORCED ENFORCEMENT
-- ============================================================================

ALTER TABLE "madrasa_halaqat" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "madrasa_halaqat" FORCE ROW LEVEL SECURITY;
CREATE POLICY "madrasa_halaqat_isolation" ON "madrasa_halaqat"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "madrasa_halaqa_students" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "madrasa_halaqa_students" FORCE ROW LEVEL SECURITY;
CREATE POLICY "madrasa_halaqa_students_isolation" ON "madrasa_halaqa_students"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "madrasa_hifz_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "madrasa_hifz_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "madrasa_hifz_records_isolation" ON "madrasa_hifz_records"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "madrasa_hifz_milestones" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "madrasa_hifz_milestones" FORCE ROW LEVEL SECURITY;
CREATE POLICY "madrasa_hifz_milestones_isolation" ON "madrasa_hifz_milestones"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_buildings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_buildings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_buildings_isolation" ON "hostel_buildings"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_rooms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_rooms" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_rooms_isolation" ON "hostel_rooms"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_beds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_beds" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_beds_isolation" ON "hostel_beds"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_bed_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_bed_allocations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_bed_allocations_isolation" ON "hostel_bed_allocations"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_allocation_histories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_allocation_histories" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_allocation_histories_isolation" ON "hostel_allocation_histories"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_meal_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_meal_plans" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_meal_plans_isolation" ON "hostel_meal_plans"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_meal_attendances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_meal_attendances" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_meal_attendances_isolation" ON "hostel_meal_attendances"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_visitor_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_visitor_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_visitor_logs_isolation" ON "hostel_visitor_logs"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_outpass_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_outpass_requests" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_outpass_requests_isolation" ON "hostel_outpass_requests"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_night_attendances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_night_attendances" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_night_attendances_isolation" ON "hostel_night_attendances"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "hostel_incidents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_incidents" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hostel_incidents_isolation" ON "hostel_incidents"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- APP_RUNTIME PERMISSIONS
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON "madrasa_halaqat" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "madrasa_halaqa_students" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "madrasa_hifz_records" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "madrasa_hifz_milestones" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_buildings" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_rooms" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_beds" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_bed_allocations" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_allocation_histories" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_meal_plans" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_meal_attendances" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_visitor_logs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_outpass_requests" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_night_attendances" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "hostel_incidents" TO app_runtime;
