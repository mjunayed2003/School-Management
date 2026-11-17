-- CreateEnum
CREATE TYPE "StudentAttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'LEAVE', 'HOLIDAY');

-- CreateEnum
CREATE TYPE "AttendanceMarkMethod" AS ENUM ('MANUAL', 'QR_STUDENT', 'QR_TEACHER', 'SYSTEM_HOLIDAY');

-- CreateEnum
CREATE TYPE "StaffAttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'ON_LEAVE', 'HOLIDAY');

-- CreateEnum
CREATE TYPE "LeaveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateTable: attendance_settings
CREATE TABLE "attendance_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "weekly_off_days" VARCHAR(20)[] NOT NULL DEFAULT ARRAY['FRIDAY', 'SATURDAY']::VARCHAR(20)[],
    "edit_lock_window_minutes" INTEGER NOT NULL DEFAULT 1440,
    "qr_validity_seconds" INTEGER NOT NULL DEFAULT 60,
    "enable_period_attendance" BOOLEAN NOT NULL DEFAULT false,
    "enable_absent_sms" BOOLEAN NOT NULL DEFAULT true,
    "absent_sms_template_code" VARCHAR(100) NOT NULL DEFAULT 'STUDENT_ABSENT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "attendance_settings_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "attendance_settings_tenant_id_key" UNIQUE ("tenant_id"),
    CONSTRAINT "attendance_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: attendance_holidays
CREATE TABLE "attendance_holidays" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "description" VARCHAR(255),
    "is_recurring" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_holidays_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "attendance_holidays_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "attendance_holidays_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: student_attendance_records
CREATE TABLE "student_attendance_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "period" VARCHAR(50) NOT NULL DEFAULT 'DAILY',
    "status" "StudentAttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "mark_method" "AttendanceMarkMethod" NOT NULL DEFAULT 'MANUAL',
    "marked_by_id" UUID,
    "remarks" VARCHAR(255),
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "override_reason" TEXT,
    "override_by_id" UUID,
    "overridden_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_attendance_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_attendance_records_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "student_attendance_records_tenant_id_student_id_date_period_key" UNIQUE ("tenant_id", "student_id", "date", "period"),
    CONSTRAINT "student_attendance_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "student_attendance_records_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "student_attendance_records_section_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: staff_attendance_records
CREATE TABLE "staff_attendance_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "status" "StaffAttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "check_in_time" TIMESTAMPTZ(6),
    "check_out_time" TIMESTAMPTZ(6),
    "mark_method" "AttendanceMarkMethod" NOT NULL DEFAULT 'MANUAL',
    "marked_by_id" UUID,
    "remarks" VARCHAR(255),
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "override_reason" TEXT,
    "override_by_id" UUID,
    "overridden_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_attendance_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_attendance_records_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "staff_attendance_records_tenant_id_teacher_id_date_key" UNIQUE ("tenant_id", "teacher_id", "date"),
    CONSTRAINT "staff_attendance_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_attendance_records_teacher_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: staff_leave_types
CREATE TABLE "staff_leave_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "days_per_year" INTEGER NOT NULL DEFAULT 10,
    "is_paid" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_leave_types_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_leave_types_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "staff_leave_types_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "staff_leave_types_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: staff_leave_balances
CREATE TABLE "staff_leave_balances" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "leave_type_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "allocated_days" INTEGER NOT NULL DEFAULT 0,
    "used_days" INTEGER NOT NULL DEFAULT 0,
    "pending_days" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_leave_balances_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_leave_balances_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "staff_leave_balances_tenant_id_teacher_leave_year_key" UNIQUE ("tenant_id", "teacher_id", "leave_type_id", "year"),
    CONSTRAINT "staff_leave_balances_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_leave_balances_teacher_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_leave_balances_leave_type_fkey" FOREIGN KEY ("tenant_id", "leave_type_id") REFERENCES "staff_leave_types"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: staff_leave_requests
CREATE TABLE "staff_leave_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "leave_type_id" UUID NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "total_days" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_leave_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_leave_requests_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "staff_leave_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_leave_requests_teacher_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "staff_leave_requests_leave_type_fkey" FOREIGN KEY ("tenant_id", "leave_type_id") REFERENCES "staff_leave_types"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: qr_attendance_scans
CREATE TABLE "qr_attendance_scans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "period" VARCHAR(50) NOT NULL DEFAULT 'DAILY',
    "qr_window" VARCHAR(64) NOT NULL,
    "scanned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scanned_by" VARCHAR(50) NOT NULL DEFAULT 'STUDENT',

    CONSTRAINT "qr_attendance_scans_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "qr_attendance_scans_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "qr_attendance_scans_tenant_id_student_date_period_window_key" UNIQUE ("tenant_id", "student_id", "date", "period", "qr_window"),
    CONSTRAINT "qr_attendance_scans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "qr_attendance_scans_section_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "qr_attendance_scans_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Indexes
CREATE INDEX "attendance_holidays_tenant_id_start_date_end_date_idx" ON "attendance_holidays"("tenant_id", "start_date", "end_date");
CREATE INDEX "student_attendance_records_tenant_id_section_id_date_idx" ON "student_attendance_records"("tenant_id", "section_id", "date");
CREATE INDEX "student_attendance_records_tenant_id_date_idx" ON "student_attendance_records"("tenant_id", "date");
CREATE INDEX "staff_attendance_records_tenant_id_date_idx" ON "staff_attendance_records"("tenant_id", "date");
CREATE INDEX "staff_leave_balances_tenant_id_teacher_id_idx" ON "staff_leave_balances"("tenant_id", "teacher_id");
CREATE INDEX "staff_leave_requests_tenant_id_teacher_id_status_idx" ON "staff_leave_requests"("tenant_id", "teacher_id", "status");
CREATE INDEX "staff_leave_requests_tenant_id_status_idx" ON "staff_leave_requests"("tenant_id", "status");
CREATE INDEX "qr_attendance_scans_tenant_id_section_id_date_idx" ON "qr_attendance_scans"("tenant_id", "section_id", "date");

-- Security: Enable & Force Row-Level Security
ALTER TABLE "attendance_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "attendance_settings" FORCE ROW LEVEL SECURITY;

ALTER TABLE "attendance_holidays" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "attendance_holidays" FORCE ROW LEVEL SECURITY;

ALTER TABLE "student_attendance_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_attendance_records" FORCE ROW LEVEL SECURITY;

ALTER TABLE "staff_attendance_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_attendance_records" FORCE ROW LEVEL SECURITY;

ALTER TABLE "staff_leave_types" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_leave_types" FORCE ROW LEVEL SECURITY;

ALTER TABLE "staff_leave_balances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_leave_balances" FORCE ROW LEVEL SECURITY;

ALTER TABLE "staff_leave_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_leave_requests" FORCE ROW LEVEL SECURITY;

ALTER TABLE "qr_attendance_scans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "qr_attendance_scans" FORCE ROW LEVEL SECURITY;

-- Tenant Isolation Policies
CREATE POLICY "attendance_settings_tenant_isolation_policy" ON "attendance_settings"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "attendance_holidays_tenant_isolation_policy" ON "attendance_holidays"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "student_attendance_records_tenant_isolation_policy" ON "student_attendance_records"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "staff_attendance_records_tenant_isolation_policy" ON "staff_attendance_records"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "staff_leave_types_tenant_isolation_policy" ON "staff_leave_types"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "staff_leave_balances_tenant_isolation_policy" ON "staff_leave_balances"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "staff_leave_requests_tenant_isolation_policy" ON "staff_leave_requests"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "qr_attendance_scans_tenant_isolation_policy" ON "qr_attendance_scans"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- Security: Grants to app_runtime (non-superuser DML role)
GRANT SELECT, INSERT, UPDATE, DELETE ON "attendance_settings" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "attendance_holidays" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "student_attendance_records" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "staff_attendance_records" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "staff_leave_types" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "staff_leave_balances" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "staff_leave_requests" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "qr_attendance_scans" TO app_runtime;

