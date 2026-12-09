-- Per-Staff Shift & Custom Weekly Offday Schedules + Institution Default Working Hours
-- Allows assigning different shifts (e.g. 10:00-13:00 vs 09:00-16:00) and per-staff
-- weekly offdays (e.g. only FRIDAY vs FRIDAY+SATURDAY) per Teacher, Accountant, or Librarian.

ALTER TABLE "attendance_settings"
  ADD COLUMN IF NOT EXISTS "default_shift_start" VARCHAR(5) NOT NULL DEFAULT '09:00',
  ADD COLUMN IF NOT EXISTS "default_shift_end" VARCHAR(5) NOT NULL DEFAULT '16:00';

CREATE TABLE IF NOT EXISTS "staff_attendance_schedules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "teacher_id" UUID,
  "user_id" UUID,
  "shift_name" VARCHAR(100) NOT NULL DEFAULT 'General Shift',
  "start_time" VARCHAR(5) NOT NULL DEFAULT '09:00',
  "end_time" VARCHAR(5) NOT NULL DEFAULT '16:00',
  "weekly_off_days" VARCHAR(20)[] NOT NULL DEFAULT ARRAY['FRIDAY']::VARCHAR(20)[],
  "use_institution_off_days" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "staff_attendance_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "staff_attendance_schedules_target_chk" CHECK ("teacher_id" IS NOT NULL OR "user_id" IS NOT NULL),
  CONSTRAINT "staff_attendance_schedules_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "staff_attendance_schedules_tenant_id_teacher_id_fkey"
    FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "staff_attendance_schedules_tenant_id_user_id_fkey"
    FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "staff_attendance_schedules_tenant_id_id_key"
  ON "staff_attendance_schedules"("tenant_id", "id");

CREATE UNIQUE INDEX IF NOT EXISTS "staff_attendance_schedules_tenant_id_teacher_id_key"
  ON "staff_attendance_schedules"("tenant_id", "teacher_id");

CREATE UNIQUE INDEX IF NOT EXISTS "staff_attendance_schedules_tenant_id_user_id_key"
  ON "staff_attendance_schedules"("tenant_id", "user_id");

CREATE INDEX IF NOT EXISTS "staff_attendance_schedules_tenant_id_idx"
  ON "staff_attendance_schedules"("tenant_id");

-- Enforce strict tenant-isolated Row-Level Security (AGENTS.md Rule 1 & 4)
ALTER TABLE "staff_attendance_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_attendance_schedules" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_policy ON "staff_attendance_schedules";
CREATE POLICY tenant_isolation_policy ON "staff_attendance_schedules"
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "staff_attendance_schedules" TO app_runtime;
  END IF;
END $$;
